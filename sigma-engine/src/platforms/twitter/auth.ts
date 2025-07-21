import logger from "@squib/logger"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { agentErrorsTable, db, TwitterCredentials } from "@squib/db"
import { CookieJar, Cookie } from "tough-cookie"
import { getSupabase } from "../../utils/getSupabase"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { writeFileSync } from "fs"
import {
  fetch as undiciFetch,
  RequestInfo as UndiciRequestInfo,
  RequestInit as UndiciRequestInit,
  Response as UndiciResponse,
  Headers as UndiciHeaders,
  ProxyAgent,
} from "undici"
import { decryptPassword } from "@squib/encryption"

interface TwitterCookie {
  key: string
  value: string
  domain: string
  path?: string
  secure?: boolean
  httpOnly?: boolean
  sameSite?: string
}

interface TwitterFlowRequest {
  flow_name?: string
  input_flow_data?: Record<string, unknown>
  flow_token?: string
  subtask_inputs?: Array<{
    subtask_id: string
    [key: string]: any
  }>
}

interface TwitterFlowResponse {
  errors?: Array<{
    code: number
    message: string
  }>
  flow_token?: string
  status?: string
  subtasks?: Array<{
    subtask_id: string
    enter_text?: any
    [key: string]: any
  }>
}

interface AuthResult {
  success: boolean
  error?: string
}

export class TwitterAuthClient {
  private cookieJar: CookieJar
  private credentials: TwitterCredentials
  private runtime: SigmaRuntime | null = null
  private proxyConfig: AgentProxyConfig
  private bearerToken: string
  private guestToken: string | null = null
  private isAuthenticated: boolean = false

  constructor(
    credentials: TwitterCredentials,
    runtime?: SigmaRuntime,
    proxyConfig?: AgentProxyConfig,
  ) {
    if (!process.env.TWITTER_BEARER_TOKEN) {
      logger.error("TWITTER_BEARER_TOKEN is not set")
      throw new Error("TWITTER_BEARER_TOKEN is not set")
    }
    this.bearerToken = process.env.TWITTER_BEARER_TOKEN
    this.credentials = credentials
    this.runtime = runtime || null
    this.proxyConfig = proxyConfig || { enabled: false }
    this.cookieJar = new CookieJar()
  }

  /**
   * Create fetch with proxy support
   */
  createProxiedFetch(): typeof undiciFetch {
    const proxyConfig = this.proxyConfig
    if (!proxyConfig.enabled || !proxyConfig.proxyUrl || !proxyConfig.ca) {
      return undiciFetch
    }

    const dispatcher = new ProxyAgent({
      uri: proxyConfig.proxyUrl,
      // requestTls: {
      //   ca: [ca],
      // },
    })

    return (input: UndiciRequestInfo, init?: UndiciRequestInit) => {
      return undiciFetch(input, {
        ...init,
        dispatcher: dispatcher,
      })
    }
  }

  /**
   * Main authentication method - tries cached cookies first, then fresh login
   */
  async authenticate(): Promise<AuthResult> {
    try {
      logger.info(
        `Authenticating Twitter user: ${this.credentials.username}${this.proxyConfig.enabled ? ` (via proxy url: ${this.proxyConfig.proxyUrl})` : ""}`,
      )

      // Try cached cookies first
      const cachedResult = await this.tryAuthenticateWithCache()
      if (cachedResult.success) {
        this.isAuthenticated = true
        logger.info("Successfully authenticated with cached cookies")
        return cachedResult
      } else {
        logger.warn("Cached authentication failed: ", cachedResult.error)
      }

      logger.info("Performing fresh login")
      const loginResult = await this.performFreshLogin()

      if (loginResult.success) {
        this.isAuthenticated = true
        await this.saveCookiesToCache()
        logger.info("Successfully authenticated with fresh login")
      }

      return loginResult
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      logger.error(`Twitter authentication failed: ${errorMessage}`)
      return { success: false, error: errorMessage }
    }
  }

  /**
   * Check if currently authenticated
   */
  async isValid(): Promise<boolean> {
    if (!this.isAuthenticated) {
      return false
    }

    try {
      // Test authentication with a lightweight API call
      return await this.validateAuthState()
    } catch (error) {
      logger.error("Authentication validation failed:", error)
      this.isAuthenticated = false
      return false
    }
  }

  /**
   * Get authenticated fetch function for making API calls
   */
  async getAuthenticatedFetch(): Promise<
    (input: UndiciRequestInfo, init?: UndiciRequestInit) => Promise<UndiciResponse>
  > {
    if (!this.isAuthenticated) {
      throw new Error("Not authenticated - call authenticate() first")
    }

    return async (input: UndiciRequestInfo, init?: UndiciRequestInit): Promise<UndiciResponse> => {
      const headers = new UndiciHeaders(init?.headers)
      await this.installAuthHeaders(headers)

      const proxiedFetch = this.createProxiedFetch()
      return proxiedFetch(input, {
        ...init,
        headers: headers as any,
      })
    }
  }

  /**
   * Install authentication headers into a Headers object
   */
  async installAuthHeaders(headers: Headers): Promise<void> {
    const onboardingTaskUrl = "https://api.twitter.com/1.1/onboarding/task.json"

    headers.set("authorization", `Bearer ${this.bearerToken}`)
    headers.set(
      "User-Agent",
      "Mozilla/5.0 (Linux; Android 11; Nokia G20) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.88 Mobile Safari/537.36",
    )
    headers.set("x-twitter-auth-type", "OAuth2Client")
    headers.set("x-twitter-active-user", "yes")
    headers.set("x-twitter-client-language", "en")

    // Add cookies from onboarding task URL like Eliza does
    const cookieString = await this.cookieJar.getCookieString(onboardingTaskUrl)
    if (cookieString) {
      headers.set("cookie", cookieString)
    }

    // Add CSRF token if available - get from onboarding task URL
    const cookies = await this.cookieJar.getCookies(onboardingTaskUrl)
    const csrfCookie = cookies.find((cookie) => cookie.key === "ct0")
    if (csrfCookie) {
      headers.set("x-csrf-token", csrfCookie.value)
    }

    // Add guest token if available
    if (this.guestToken) {
      headers.set("x-guest-token", this.guestToken)
    }
  }

  /**
   * Try to authenticate using cached cookies
   */
  private async tryAuthenticateWithCache(): Promise<AuthResult> {
    if (!this.runtime) {
      return { success: false, error: "No runtime available for cache" }
    }

    try {
      // Load cookies from cache
      const cachedCookies = await this.runtime.getCache<TwitterCookie[]>(
        `twitter_cookies_${this.credentials.username}`,
      )
      const cachedGuestToken = await this.runtime.getCache<string>(
        `twitter_guest_token_${this.credentials.username}`,
      )

      if (!cachedCookies || cachedCookies.length === 0) {
        return { success: false, error: "No cached cookies found" }
      }

      // Restore cookies to jar
      await this.restoreCookiesFromCache(cachedCookies)
      this.guestToken = cachedGuestToken || null

      // Test the cached authentication
      const isValid = await this.validateAuthState()
      if (isValid) {
        return { success: true }
      } else {
        return { success: false, error: "Cached cookies are invalid" }
      }
    } catch (error) {
      logger.error("Error trying cached authentication:", error)
      return { success: false, error: "Failed to load cached authentication" }
    }
  }

  /**
   * Perform fresh login using username/password
   */
  private async performFreshLogin(): Promise<AuthResult> {
    try {
      // Initialize guest token
      await this.updateGuestToken()

      // Reset cookies for fresh login
      this.cookieJar = new CookieJar()

      // Start login flow
      let flowResult = await this.initializeLoginFlow()

      // Process flow subtasks
      while (flowResult.status === "success" && flowResult.subtask) {
        const subtask = flowResult.subtask

        if (!flowResult.flowToken) {
          return { success: false, error: "Missing flow token" }
        }

        logger.info(`Processing subtask: ${subtask.subtask_id}`)

        switch (subtask.subtask_id) {
          case "LoginJsInstrumentationSubtask":
            flowResult = await this.handleJsInstrumentationSubtask(flowResult.flowToken)
            break
          case "LoginEnterUserIdentifierSSO":
            flowResult = await this.handleEnterUserIdentifierSSO(
              flowResult.flowToken,
              this.credentials.username,
            )
            break
          case "LoginEnterAlternateIdentifierSubtask":
            flowResult = await this.handleEnterAlternateIdentifierSubtask(
              flowResult.flowToken,
              this.credentials.email || "",
            )
            break
          case "LoginEnterPassword":
            const decryptedPassword = decryptPassword(this.credentials.password)
            if (!decryptedPassword) {
              return {
                success: false,
                error: "Failed to decrypt password",
              }
            }
            flowResult = await this.handleEnterPassword(flowResult.flowToken, decryptedPassword)
            break
          case "AccountDuplicationCheck":
            flowResult = await this.handleAccountDuplicationCheck(flowResult.flowToken)
            break
          case "LoginTwoFactorAuthChooseMethod":
            // TODO: Lets see if we can actually get past this, but assuming we can't.
            await db.insert(agentErrorsTable).values({
              agentId: this.runtime?.getAgentData()?.id!,
              data: {
                type: "passkey",
              },
            })
            // just throwing this to early exit and not retry.
            throw new Error("Authentication cancell ed by user")
            break
          case "LoginTwoFactorAuthChooseMethod":
            // TODO: Implement this to show the user that they must wait until they next login.
            await db.insert(agentErrorsTable).values({
              agentId: this.runtime?.getAgentData()?.id!,
              data: {
                type: "passkey",
              },
            })
            throw new Error("Authentication cancelled by user")
            break
          case "LoginTwoFactorAuthChallenge":
            logger.info("This is the subtask: ", subtask)
            if (process.env.NODE_ENV === "development") {
              writeFileSync(
                `subtask-${this.credentials.username}-${Date.now()}.json`,
                JSON.stringify(subtask, null, 2),
              )
            }

            flowResult = await this.handleTwoFactorAuthChallenge(flowResult.flowToken)
            break

          case "LoginAcid":
            flowResult = await this.handleAcid(flowResult.flowToken, this.credentials.email || "")
            break
          case "LoginSuccessSubtask":
            flowResult = await this.handleSuccessSubtask(flowResult.flowToken)
            break
          case "DenyLoginSubtask":
            logger.info("Login denied by Twitter", subtask)
            return { success: false, error: "Login denied by Twitter" }
          default:
            return {
              success: false,
              error: `Unknown subtask: ${subtask.subtask_id}`,
            }
        }

        if (flowResult.status === "error") {
          return { success: false, error: flowResult.error }
        }
      }

      return { success: true }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      return { success: false, error: errorMessage }
    }
  }

  /**
   * Update guest token
   */
  private async updateGuestToken(): Promise<void> {
    try {
      const proxiedFetch = this.createProxiedFetch()

      const response = await proxiedFetch("https://api.twitter.com/1.1/guest/activate.json", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.bearerToken}`,
          "Content-Type": "application/json",
        },
      })

      if (!response.ok) {
        logger.error("Failed to get guest token: ", await response.text())
        throw new Error(`Failed to get guest token: ${response.status}`)
      }

      const data = (await response.json()) as { guest_token: string }
      this.guestToken = data.guest_token

      await this.updateCookiesFromResponse(response)
      logger.debug("Updated guest token successfully")
    } catch (error) {
      logger.error("Failed to update guest token:", error)
      throw error
    }
  }

  /**
   * Initialize login flow
   */
  private async initializeLoginFlow(): Promise<{
    status: string
    subtask?: any
    flowToken?: string
    error?: string
  }> {
    return await this.executeFlowTask({
      flow_name: "login",
      input_flow_data: {
        flow_context: {
          debug_overrides: {},
          start_location: {
            location: "splash_screen",
          },
        },
      },
    })
  }

  // Flow task handlers
  private async handleJsInstrumentationSubtask(flowToken: string): Promise<any> {
    return await this.executeFlowTask({
      flow_token: flowToken,
      subtask_inputs: [
        {
          subtask_id: "LoginJsInstrumentationSubtask",
          js_instrumentation: {
            response: "{}",
            link: "next_link",
          },
        },
      ],
    })
  }

  private async handleEnterUserIdentifierSSO(flowToken: string, username: string): Promise<any> {
    return await this.executeFlowTask({
      flow_token: flowToken,
      subtask_inputs: [
        {
          subtask_id: "LoginEnterUserIdentifierSSO",
          settings_list: {
            setting_responses: [
              {
                key: "user_identifier",
                response_data: {
                  text_data: { result: username },
                },
              },
            ],
            link: "next_link",
          },
        },
      ],
    })
  }

  private async handleEnterAlternateIdentifierSubtask(
    flowToken: string,
    email: string,
  ): Promise<any> {
    return await this.executeFlowTask({
      flow_token: flowToken,
      subtask_inputs: [
        {
          subtask_id: "LoginEnterAlternateIdentifierSubtask",
          enter_text: {
            text: email,
            link: "next_link",
          },
        },
      ],
    })
  }

  private async handleEnterPassword(flowToken: string, password: string): Promise<any> {
    return await this.executeFlowTask({
      flow_token: flowToken,
      subtask_inputs: [
        {
          subtask_id: "LoginEnterPassword",
          enter_password: {
            password,
            link: "next_link",
          },
        },
      ],
    })
  }

  private async handleAccountDuplicationCheck(flowToken: string): Promise<any> {
    return await this.executeFlowTask({
      flow_token: flowToken,
      subtask_inputs: [
        {
          subtask_id: "AccountDuplicationCheck",
          check_logged_in_account: {
            link: "AccountDuplicationCheck_false",
          },
        },
      ],
    })
  }

  private async handleTwoFactorAuthChallenge(flowToken: string): Promise<any> {
    const supabase = getSupabase()

    logger.info("Waiting for 2fa code from client")

    const agentData = this.runtime?.getAgentData()
    if (!agentData) {
      throw new Error("No agent data found")
    }
    logger.info("Agent data: ", agentData.id)
    const channel = supabase.channel(`2fa-${agentData.id}`)

    const TIMEOUT_MS = 300000 // 5 minutes
    const MAX_ATTEMPTS = 3 // Maximum number of 2FA attempts

    let attemptCount = 0
    let currentFlowToken = flowToken

    while (attemptCount < MAX_ATTEMPTS) {
      attemptCount++
      logger.info(`2FA attempt ${attemptCount}/${MAX_ATTEMPTS}`)

      try {
        const code = await Promise.race([
          new Promise<string>((resolve, reject) => {
            let resolved = false
            let timeoutId: NodeJS.Timeout

            const cleanup = () => {
              if (timeoutId) clearTimeout(timeoutId)
              if (attemptCount >= MAX_ATTEMPTS) {
                channel.unsubscribe()
              }
            }

            const handleBroadcast = (payload: any) => {
              if (resolved) return // Prevent multiple resolutions

              logger.info("Received broadcast payload:", payload)

              if (payload?.payload?.message) {
                const message = payload.payload.message as string

                if (message === "cancel-start") {
                  resolved = true
                  cleanup()
                  reject(new Error("Authentication cancelled by user"))
                  return
                }

                resolved = true
                cleanup()
                resolve(message)
              }
            }

            const handleSubscribe = (status: string) => {
              logger.info("Subscription status:", status)

              if (status === "SUBSCRIBED") {
                logger.info("Successfully subscribed to 2fa channel")
                // Send notification that 2fa is needed
                channel
                  .send({
                    type: "broadcast",
                    event: "sigma",
                    payload: {
                      message: "2fa-needed",
                    },
                  })
                  .catch((err) => {
                    logger.error("Failed to send 2fa-needed message:", err)
                  })
              } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
                if (!resolved) {
                  resolved = true
                  cleanup()
                  reject(new Error(`Failed to subscribe to 2fa channel: ${status}`))
                }
              }
            }

            // Set up event listeners
            channel.on("broadcast", { event: "client" }, handleBroadcast)

            // Subscribe with error handling (only on first attempt)
            if (attemptCount === 1) {
              channel.subscribe(handleSubscribe)
            }

            // Set timeout
            timeoutId = setTimeout(() => {
              if (!resolved) {
                resolved = true
                cleanup()
                reject(new Error("Timeout waiting for 2fa code"))
              }
            }, TIMEOUT_MS)
          }),

          // Alternative: Add a separate timeout promise
          new Promise<never>((_, reject) => {
            setTimeout(() => {
              reject(new Error("2FA code timeout"))
            }, TIMEOUT_MS)
          }),
        ])

        logger.info("2fa code received: ", code)

        // Try to submit the 2FA code
        const result = await this.executeFlowTask({
          flow_token: currentFlowToken,
          subtask_inputs: [
            {
              subtask_id: "LoginTwoFactorAuthChallenge",
              enter_text: {
                link: "next_link",
                text: code,
              },
            },
          ],
        })

        // Check if the result contains an error about incorrect 2FA code
        if (result.status === "error" && result.error) {
          // Check for the specific 2FA error code 399
          if (result.error.includes("399") && result.error.includes("Incorrect")) {
            logger.warn(`2FA code incorrect on attempt ${attemptCount}, retrying...`)

            // Send message to frontend that the code was wrong
            await channel.send({
              type: "broadcast",
              event: "sigma",
              payload: {
                message: "2fa-wrong",
              },
            })

            // If we have more attempts, continue the loop
            if (attemptCount < MAX_ATTEMPTS) {
              continue
            } else {
              // Max attempts reached
              logger.error("Maximum 2FA attempts reached")
              channel.unsubscribe()
              throw new Error("Maximum 2FA attempts exceeded")
            }
          } else {
            // Some other error, don't retry
            logger.error("2FA submission failed with non-retry error:", result.error)
            channel.unsubscribe()
            throw new Error(result.error)
          }
        }

        // Success case
        if (result.status === "success") {
          logger.info("2FA authentication successful")

          // Send success message to frontend
          await channel.send({
            type: "broadcast",
            event: "sigma",
            payload: {
              message: "2fa-success",
            },
          })

          channel.unsubscribe()
          return result
        }

        // Update flow token if provided in response
        if (result.flowToken) {
          currentFlowToken = result.flowToken
        }

        // If we get here, something unexpected happened
        logger.error("Unexpected 2FA result:", result)
        channel.unsubscribe()
        throw new Error("Unexpected 2FA authentication result")
      } catch (error) {
        if (error instanceof Error && error.message === "Authentication cancelled by user") {
          logger.info("2FA authentication cancelled by user")
          channel.unsubscribe()
          throw error
        }

        logger.error(`2FA attempt ${attemptCount} failed:`, error)

        // If we've reached max attempts, give up
        if (attemptCount >= MAX_ATTEMPTS) {
          logger.error("Maximum 2FA attempts reached")
          channel.unsubscribe()
          throw new Error("Maximum 2FA attempts exceeded")
        }

        // For other errors (timeout, network issues), retry
        continue
      }
    }

    // This should never be reached, but just in case
    channel.unsubscribe()
    throw new Error("2FA authentication failed after all attempts")
  }

  private async handleAcid(flowToken: string, email?: string): Promise<any> {
    return await this.executeFlowTask({
      flow_token: flowToken,
      subtask_inputs: [
        {
          subtask_id: "LoginAcid",
          enter_text: {
            text: email,
            link: "next_link",
          },
        },
      ],
    })
  }

  private async handleSuccessSubtask(flowToken: string): Promise<any> {
    return await this.executeFlowTask({
      flow_token: flowToken,
      subtask_inputs: [],
    })
  }

  /**
   * Execute a flow task
   */
  private async executeFlowTask(data: TwitterFlowRequest): Promise<{
    status: string
    subtask?: any
    flowToken?: string
    error?: string
  }> {
    const onboardingTaskUrl = "https://api.twitter.com/1.1/onboarding/task.json"

    if (!this.guestToken) {
      throw new Error("Guest token not available")
    }

    const guestToken = this.guestToken // TypeScript assertion after null check

    const headers: Record<string, string> = {
      authorization: `Bearer ${this.bearerToken}`,
      "content-type": "application/json",
      "User-Agent":
        "Mozilla/5.0 (Linux; Android 11; Nokia G20) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.88 Mobile Safari/537.36",
      "x-guest-token": guestToken,
      "x-twitter-auth-type": "OAuth2Client",
      "x-twitter-active-user": "yes",
      "x-twitter-client-language": "en",
    }

    // Add cookie header - use onboardingTaskUrl for consistency
    const cookieString = await this.cookieJar.getCookieString(onboardingTaskUrl)
    if (cookieString) {
      headers["cookie"] = cookieString
    }

    // Add CSRF token if available - get from onboardingTaskUrl
    const cookies = await this.cookieJar.getCookies(onboardingTaskUrl)
    const csrfCookie = cookies.find((cookie) => cookie.key === "ct0")
    if (csrfCookie) {
      headers["x-csrf-token"] = csrfCookie.value
    }

    const proxiedFetch = this.createProxiedFetch()

    const response = await proxiedFetch(onboardingTaskUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(data),
    })

    // Update cookies from response
    await this.updateCookiesFromResponse(response)

    if (!response.ok) {
      const errorText = await response.text()
      return { status: "error", error: errorText }
    }

    const flow = (await response.json()) as TwitterFlowResponse

    if (flow.errors?.length) {
      const error = flow.errors[0]
      return {
        status: "error",
        error: `Authentication error (${error.code}): ${error.message}`,
      }
    }

    if (!flow.flow_token) {
      return { status: "error", error: "flow_token not found" }
    }

    let subtask = flow.subtasks?.length ? flow.subtasks[0] : undefined

    if (
      (flow.subtasks?.length ?? 0) > 1 &&
      flow.subtasks?.[0]?.cta?.primary_text?.text === "Suspicious login prevented"
    ) {
      subtask = flow.subtasks?.[1]
    }

    if (subtask?.subtask_id === "DenyLoginSubtask") {
      return {
        status: "error",
        error: "Authentication error: DenyLoginSubtask",
      }
    }

    return {
      status: "success",
      subtask,
      flowToken: flow.flow_token,
    }
  }

  /**
   * Validate authentication state by making a test request
   */
  private async validateAuthState(): Promise<boolean> {
    try {
      const headers = new Headers()
      await this.installAuthHeaders(headers)

      const proxiedFetch = this.createProxiedFetch()
      const url = "https://api.twitter.com/1.1/account/verify_credentials.json"
      const response = await proxiedFetch(url, {
        method: "GET",
        headers: headers as any,
      })

      await this.updateCookiesFromResponse(response)

      return response.status === 200 || response.status === 404
    } catch (error) {
      logger.error("Authentication validation failed:", error)
      return false
    }
  }

  /**
   * Update cookies from a response
   */
  private async updateCookiesFromResponse(response: UndiciResponse): Promise<void> {
    const setCookieHeaders = response.headers.get("set-cookie")
    if (!setCookieHeaders) return

    // Split cookies more carefully - some may contain commas in values
    const cookieStrings = this.splitCookiesString(setCookieHeaders)

    for (const cookieString of cookieStrings) {
      try {
        const cookie = Cookie.parse(cookieString)
        if (cookie) {
          // Construct proper URL for cookie setting
          const protocol = cookie.secure ? "https" : "http"
          const domain = cookie.domain || ".twitter.com"
          const path = cookie.path || "/"
          const cookieUrl = `${protocol}://${domain.startsWith(".") ? domain.substring(1) : domain}${path}`

          await this.cookieJar.setCookie(cookie, cookieUrl)
        }
      } catch (error) {
        logger.debug("Failed to parse cookie:", error)
      }
    }
  }

  /**
   * Split cookie strings more carefully than simple comma split
   */
  private splitCookiesString(setCookieValue: string): string[] {
    // Basic implementation - can be improved
    const cookies: string[] = []
    let current = ""
    let inQuotes = false

    for (let i = 0; i < setCookieValue.length; i++) {
      const char = setCookieValue[i]

      if (char === '"') {
        inQuotes = !inQuotes
      }

      if (char === "," && !inQuotes) {
        // Look ahead to see if next part looks like start of new cookie
        const remaining = setCookieValue.substring(i + 1).trim()
        if (remaining && /^[a-zA-Z]/.test(remaining)) {
          cookies.push(current.trim())
          current = ""
          continue
        }
      }

      current += char
    }

    if (current.trim()) {
      cookies.push(current.trim())
    }

    return cookies.filter((c) => c.length > 0)
  }

  /**
   * Save cookies to cache
   */
  private async saveCookiesToCache(): Promise<void> {
    if (!this.runtime) return

    try {
      const cookies = await this.cookieJar.getCookies("https://twitter.com")
      const cookieData: TwitterCookie[] = cookies.map((cookie) => ({
        key: cookie.key,
        value: cookie.value,
        domain: cookie.domain || ".twitter.com",
        path: cookie.path || "/",
        secure: cookie.secure,
        httpOnly: cookie.httpOnly,
        sameSite: cookie.sameSite as string,
      }))

      await this.runtime.setCache(`twitter_cookies_${this.credentials.username}`, cookieData)
      if (this.guestToken) {
        await this.runtime.setCache(
          `twitter_guest_token_${this.credentials.username}`,
          this.guestToken,
        )
      }

      logger.debug(`Saved ${cookieData.length} cookies to cache`)
    } catch (error) {
      logger.error("Failed to save cookies to cache:", error)
    }
  }

  /**
   * Restore cookies from cache
   */
  private async restoreCookiesFromCache(cachedCookies: TwitterCookie[]): Promise<void> {
    this.cookieJar = new CookieJar()

    for (const cookieData of cachedCookies) {
      try {
        const cookie = new Cookie({
          key: cookieData.key,
          value: cookieData.value,
          domain: cookieData.domain,
          path: cookieData.path || "/",
          secure: cookieData.secure,
          httpOnly: cookieData.httpOnly,
          sameSite: cookieData.sameSite as any,
        })

        await this.cookieJar.setCookie(cookie, "https://twitter.com")
      } catch (error) {
        logger.debug("Failed to restore cookie:", error)
      }
    }

    logger.debug(`Restored ${cachedCookies.length} cookies from cache`)
  }

  /**
   * Clear authentication state
   */
  async clearAuth(): Promise<void> {
    this.isAuthenticated = false
    this.guestToken = null
    this.cookieJar = new CookieJar()

    if (this.runtime) {
      try {
        await this.runtime.setCache(`twitter_cookies_${this.credentials.username}`, [])
        await this.runtime.setCache(`twitter_guest_token_${this.credentials.username}`, null)
      } catch (error) {
        logger.error("Failed to clear cached auth:", error)
      }
    }
  }
}
