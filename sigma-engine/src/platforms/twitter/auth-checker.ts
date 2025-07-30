import logger from "@squib/logger"
import { CookieJar, Cookie } from "tough-cookie"
import { decryptPassword } from "@squib/encryption"
import { Response as UndiciResponse } from "undici"
import getProxiedFetch from "./utils/getProxiedFetch"
import { updateCookiesFromResponse, TWITTER_URLS, TWITTER_HEADERS } from "./utils/common"
import {
  validateBearerToken,
  installAuthHeaders,
  AuthenticationContext,
} from "./utils/getAuthenticatedFetch"
import { db, credentialsTable, eq } from "@squib/db"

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

interface TwitterError {
  code: number
  message: string
}

interface ValidationResult {
  success: boolean
  error?: {
    errors: TwitterError[]
  }
  requiresTwoFactor?: boolean
}

interface TwitterCookie {
  key: string
  value: string
  domain: string
  path?: string
  secure?: boolean
  httpOnly?: boolean
  sameSite?: string
}

interface TwitterCredentials {
  username: string
  password: string
  email: string
  cookieData?: TwitterCookie[]
  credentialsId?: string
}

export class TwitterAuthChecker {
  private cookieJar: CookieJar
  private bearerToken: string
  private guestToken: string | null = null
  private userId: string

  constructor(userId: string) {
    this.bearerToken = validateBearerToken()
    this.cookieJar = new CookieJar()
    this.userId = userId
  }

  /**
   * Store cookies directly for validation
   */
  private storedCookies: TwitterCookie[] = []

  /**
   * Override to manually build cookie header
   */
  private async installAuthHeadersManually(headers: any): Promise<void> {
    // Set standard headers
    headers.set("authorization", `Bearer ${this.bearerToken}`)
    headers.set("User-Agent", TWITTER_HEADERS.USER_AGENT)
    headers.set("x-twitter-auth-type", TWITTER_HEADERS.AUTH_TYPE)
    headers.set("x-twitter-active-user", TWITTER_HEADERS.ACTIVE_USER)
    headers.set("x-twitter-client-language", TWITTER_HEADERS.CLIENT_LANGUAGE)

    // Manually build cookie string from stored cookies
    if (this.storedCookies.length > 0) {
      const cookieString = this.storedCookies.map((c) => `${c.key}=${c.value}`).join("; ")
      headers.set("cookie", cookieString)
      logger.info(`Manually set cookie header with ${this.storedCookies.length} cookies`)
    }

    // Add CSRF token
    const csrfCookie = this.storedCookies.find((c) => c.key === "ct0")
    if (csrfCookie) {
      headers.set("x-csrf-token", csrfCookie.value)
    }

    // Add guest token
    if (this.guestToken) {
      headers.set("x-guest-token", this.guestToken)
    }
  }

  /**
   * Validate Twitter credentials by attempting authentication
   */
  async validateCredentials(credentials: TwitterCredentials): Promise<ValidationResult> {
    try {
      logger.info(`Validating Twitter credentials for user: ${this.userId}`)

      // Try cookie validation first if cookies are provided
      if (credentials.cookieData && credentials.cookieData.length > 0) {
        logger.info(`Attempting validation with ${credentials.cookieData.length} cookies`)
        const cookieResult = await this.validateWithCookies(credentials.cookieData, credentials)
        if (cookieResult.success) {
          logger.info("Cookie validation successful")
          return cookieResult
        }
        logger.warn("Cookie validation failed, falling back to password authentication")
      }

      // Initialize guest token for password authentication
      await this.updateGuestToken()

      // Reset cookies for fresh validation
      this.cookieJar = new CookieJar()

      // Start login flow
      let flowResult = await this.initializeLoginFlow()

      // Process flow subtasks
      while (flowResult.status === "success" && flowResult.subtask) {
        const subtask = flowResult.subtask

        if (!flowResult.flowToken) {
          return {
            success: false,
            error: { errors: [{ code: 998, message: "Missing flow token" }] },
          }
        }

        logger.debug(`Processing subtask: ${subtask.subtask_id}`)

        switch (subtask.subtask_id) {
          case "LoginJsInstrumentationSubtask":
            flowResult = await this.handleJsInstrumentationSubtask(flowResult.flowToken)
            break
          case "LoginEnterUserIdentifierSSO":
            flowResult = await this.handleEnterUserIdentifierSSO(
              flowResult.flowToken,
              credentials.username,
            )
            break
          case "LoginEnterAlternateIdentifierSubtask":
            flowResult = await this.handleEnterAlternateIdentifierSubtask(
              flowResult.flowToken,
              credentials.email,
            )
            break
          case "LoginEnterPassword":
            const decryptedPassword = decryptPassword(credentials.password)
            if (!decryptedPassword) {
              logger.error(
                `Failed to decrypt password for ${credentials.password}, result: ${decryptedPassword}`,
              )
              return {
                success: false,
                error: { errors: [{ code: 998, message: "Failed to decrypt password" }] },
              }
            }
            flowResult = await this.handleEnterPassword(flowResult.flowToken, decryptedPassword)
            break
          case "AccountDuplicationCheck":
            flowResult = await this.handleAccountDuplicationCheck(flowResult.flowToken)
            break
          case "LoginTwoFactorAuthChooseMethod":
          case "LoginTwoFactorAuthChallenge":
            // If we reach 2FA, the credentials are valid
            logger.info("Credentials valid - 2FA required")
            return { success: true, requiresTwoFactor: true }
          case "LoginAcid":
            flowResult = await this.handleAcid(flowResult.flowToken, credentials.email)
            break
          case "LoginSuccessSubtask":
            // Complete success
            logger.info("Credentials valid - login successful")
            return { success: true }
          case "DenyLoginSubtask":
            logger.info("Login denied by Twitter", subtask)
            return {
              success: false,
              error: { errors: [{ code: 997, message: "Login denied by Twitter" }] },
            }
          default:
            return {
              success: false,
              error: { errors: [{ code: 996, message: `Unknown subtask: ${subtask.subtask_id}` }] },
            }
        }

        if (flowResult.status === "error") {
          if (flowResult.twitterErrors) {
            const codes = flowResult.twitterErrors.map((err) => err.code)
            logger.warn(
              `Twitter credential validation failed for ${credentials.username} with error codes ${codes.join(", ")}`,
              flowResult.twitterErrors,
            )
            return {
              success: false,
              error: {
                errors: flowResult.twitterErrors,
              },
            }
          } else {
            logger.warn(
              `Twitter credential validation failed for ${credentials.username}`,
              flowResult.error,
            )
            if (flowResult.error) {
              try {
                const parsed = JSON.parse(flowResult.error)
                return {
                  success: false,
                  error: parsed,
                }
              } catch (error) {
                logger.warn(
                  `failed to parse twitter errors for ${credentials.username}`,
                  flowResult.error,
                )
                return {
                  success: false,
                  error: flowResult.twitterErrors,
                }
              }
            } else {
              return {
                success: false,
                error: { errors: [{ code: 995, message: flowResult.error || "Unknown error" }] },
              }
            }
          }
        }
      }

      // If we exit the loop without explicit success/failure, consider it successful
      return { success: true }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      logger.error(`Twitter credential validation failed: ${errorMessage}`)
      return { success: false, error: { errors: [{ code: 995, message: errorMessage }] } }
    }
  }

  /**
   * Update guest token
   */
  private async updateGuestToken(): Promise<void> {
    try {      
      const proxiedFetch = getProxiedFetch({ userId: this.userId })

      const response = await proxiedFetch(TWITTER_URLS.GUEST_ACTIVATE, {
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

      await updateCookiesFromResponse(response, this.cookieJar)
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
    twitterErrors?: TwitterError[]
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
  private async handleJsInstrumentationSubtask(flowToken: string): Promise<{
    status: string
    subtask?: any
    flowToken?: string
    error?: string
    twitterErrors?: TwitterError[]
  }> {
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

  private async handleEnterUserIdentifierSSO(
    flowToken: string,
    username: string,
  ): Promise<{
    status: string
    subtask?: any
    flowToken?: string
    error?: string
    twitterErrors?: TwitterError[]
  }> {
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
  ): Promise<{
    status: string
    subtask?: any
    flowToken?: string
    error?: string
    twitterErrors?: TwitterError[]
  }> {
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

  private async handleEnterPassword(
    flowToken: string,
    password: string,
  ): Promise<{
    status: string
    subtask?: any
    flowToken?: string
    error?: string
    twitterErrors?: TwitterError[]
  }> {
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

  private async handleAccountDuplicationCheck(flowToken: string): Promise<{
    status: string
    subtask?: any
    flowToken?: string
    error?: string
    twitterErrors?: TwitterError[]
  }> {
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

  private async handleAcid(
    flowToken: string,
    email?: string,
  ): Promise<{
    status: string
    subtask?: any
    flowToken?: string
    error?: string
    twitterErrors?: TwitterError[]
  }> {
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

  /**
   * Execute a flow task
   */
  private async executeFlowTask(data: TwitterFlowRequest): Promise<{
    status: string
    subtask?: any
    flowToken?: string
    error?: string
    twitterErrors?: TwitterError[]
  }> {
    const onboardingTaskUrl = TWITTER_URLS.ONBOARDING_TASK

    if (!this.guestToken) {
      throw new Error("Guest token not available")
    }

    const guestToken = this.guestToken

    const headers: Record<string, string> = {
      authorization: `Bearer ${this.bearerToken}`,
      "content-type": "application/json",
      "User-Agent": TWITTER_HEADERS.USER_AGENT,
      "x-guest-token": guestToken,
      "x-twitter-auth-type": TWITTER_HEADERS.AUTH_TYPE,
      "x-twitter-active-user": TWITTER_HEADERS.ACTIVE_USER,
      "x-twitter-client-language": TWITTER_HEADERS.CLIENT_LANGUAGE,
    }

    // Add cookie header
    const cookieString = await this.cookieJar.getCookieString(onboardingTaskUrl)
    if (cookieString) {
      headers["cookie"] = cookieString
    }

    // Add CSRF token if available
    const cookies = await this.cookieJar.getCookies(onboardingTaskUrl)
    const csrfCookie = cookies.find((cookie) => cookie.key === "ct0")
    if (csrfCookie) {
      headers["x-csrf-token"] = csrfCookie.value
    }

    const proxiedFetch = getProxiedFetch({ userId: this.userId })

    const response = await proxiedFetch(onboardingTaskUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(data),
    })

    // Update cookies from response
    await updateCookiesFromResponse(response, this.cookieJar)

    if (!response.ok) {
      const errorText = await response.text()
      return { status: "error", error: errorText }
    }

    const flow = (await response.json()) as TwitterFlowResponse

    if (flow.errors?.length) {
      return {
        status: "error",
        error: "Authentication error from Twitter",
        twitterErrors: flow.errors,
      }
    }

    if (!flow.flow_token) {
      return {
        status: "error",
        error: "flow_token not found",
        twitterErrors: [{ code: 998, message: "flow_token not found" }],
      }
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
        twitterErrors: [{ code: 999, message: "Authentication error: DenyLoginSubtask" }],
      }
    }

    return {
      status: "success",
      subtask,
      flowToken: flow.flow_token,
    }
  }

  /**
   * Validate using provided cookies - matches TwitterAuthClient logic
   */
  private async validateWithCookies(
    cookieData: TwitterCookie[],
    credentials: TwitterCredentials,
  ): Promise<ValidationResult> {
    try {
      logger.info(`Starting cookie validation with ${cookieData.length} cookies`)

      // Reset cookie jar
      this.cookieJar = new CookieJar()

      // Convert x.com cookies to twitter.com domain (same as TwitterAuthClient)
      const convertedCookies = cookieData.map((cookie) => {
        if (cookie.domain === "x.com" || cookie.domain === ".x.com") {
          logger.debug(
            `Converting cookie ${cookie.key} domain from ${cookie.domain} to ${cookie.domain.replace("x.com", "twitter.com")}`,
          )
          return {
            ...cookie,
            domain: cookie.domain.replace("x.com", "twitter.com"),
          }
        }
        return cookie
      })

      // Log domain distribution
      const domainCounts: Record<string, number> = {}
      convertedCookies.forEach((cookie) => {
        domainCounts[cookie.domain] = (domainCounts[cookie.domain] || 0) + 1
      })
      logger.info("Cookie domains after conversion:", domainCounts)

      // Restore cookies to jar using Cookie.fromJSON
      for (const cookieData of convertedCookies) {
        try {
          // Create a proper cookie JSON object
          const cookieJson = {
            key: cookieData.key,
            value: cookieData.value,
            domain: cookieData.domain,
            path: cookieData.path || "/",
            secure: cookieData.secure === true || (cookieData.secure as any) === "true",
            httpOnly: cookieData.httpOnly === true || (cookieData.httpOnly as any) === "true",
            sameSite: cookieData.sameSite || "lax",
            creation: new Date().toISOString(),
            lastAccessed: new Date().toISOString(),
          }

          logger.debug(`Creating cookie ${cookieData.key} with JSON:`, cookieJson)

          const cookie = Cookie.fromJSON(cookieJson)
          if (!cookie) {
            throw new Error("Failed to create cookie from JSON")
          }

          // Set the cookie - try multiple approaches
          try {
            await this.cookieJar.setCookie(cookie, "https://twitter.com")
            logger.debug(`Set cookie ${cookieData.key} for https://twitter.com`)
          } catch (e1) {
            logger.error(`Failed to set cookie for https://twitter.com:`, e1)
            try {
              await this.cookieJar.setCookie(cookie, "http://twitter.com")
              logger.debug(`Set cookie ${cookieData.key} for http://twitter.com`)
            } catch (e2) {
              logger.error(`Failed to set cookie for http://twitter.com:`, e2)
            }
          }
        } catch (error) {
          logger.error(`Failed to restore cookie ${cookieData.key}:`, error)
        }
      }

      logger.info(`Attempted to restore ${convertedCookies.length} cookies`)

      // Test cookie retrieval and debug the cookie jar
      logger.info("Testing cookie jar store...")

      // Try to get ALL cookies from the jar
      await new Promise<void>((resolve) => {
        ;(this.cookieJar as any).store.getAllCookies((err: any, cookies: any) => {
          if (err) {
            logger.error("Error getting all cookies:", err)
          } else {
            logger.info(`Total cookies in jar: ${cookies?.length || 0}`)
            if (cookies && cookies.length > 0) {
              logger.debug("First cookie in jar:", JSON.stringify(cookies[0]))
            }
          }
          resolve()
        })
      })

      const testUrls = [
        "https://twitter.com",
        "https://api.twitter.com",
        "https://api.twitter.com/1.1/onboarding/task.json",
      ]

      for (const url of testUrls) {
        const cookies = await this.cookieJar.getCookies(url)
        logger.info(`Cookies available for ${url}: ${cookies.length} cookies`)
        if (cookies.length > 0) {
          logger.debug(
            `  Sample cookies: ${cookies
              .slice(0, 3)
              .map((c) => c.key)
              .join(", ")}`,
          )
        }
      }

      // Store cookies for manual approach
      this.storedCookies = convertedCookies

      // Extract guest token from cookies if available
      const guestTokenCookie = cookieData.find((cookie) => cookie.key === "gt")
      this.guestToken = guestTokenCookie?.value || null

      // Use manual validation approach
      try {
        const { Headers: UndiciHeaders } = await import("undici")
        const headers = new UndiciHeaders()

        // Use our manual header installation
        await this.installAuthHeadersManually(headers)

        logger.info("Making manual validation request...")
        const proxiedFetch = getProxiedFetch({ userId: this.userId })
        const response = await proxiedFetch(TWITTER_URLS.VERIFY_CREDENTIALS, {
          method: "GET",
          headers: headers as any,
        })

        logger.info(`Manual validation response status: ${response.status}`)

        if (response.status === 200 || response.status === 404) {
          logger.info("Cookie authentication validated successfully")

          // Save the validated cookies to the database if credentialsId is provided
          if (credentials.credentialsId) {
            try {
              // Include guest token in cookies if available
              const cookiesToSave = [...this.storedCookies]
              if (this.guestToken && !cookiesToSave.find((c) => c.key === "gt")) {
                cookiesToSave.push({
                  key: "gt",
                  value: this.guestToken,
                  domain: ".twitter.com",
                  path: "/",
                  secure: true,
                  httpOnly: false,
                  sameSite: "Lax",
                })
              }

              await db
                .update(credentialsTable)
                .set({
                  data: {
                    client: "twitter",
                    username: credentials.username,
                    email: credentials.email,
                    password: credentials.password,
                    cookieData: cookiesToSave,
                  },
                  updatedAt: new Date(),
                })
                .where(eq(credentialsTable.id, credentials.credentialsId))

              logger.info(`Saved ${cookiesToSave.length} validated cookies to credentials`)
            } catch (error) {
              logger.error("Failed to save validated cookies to database:", error)
              // Don't fail the validation just because we couldn't save
            }
          }

          return { success: true }
        } else {
          const responseText = await response.text()
          logger.error(`Manual validation failed with status ${response.status}: ${responseText}`)
          return {
            success: false,
            error: {
              errors: [
                {
                  code: 994,
                  message: `Invalid or expired cookies (HTTP ${response.status})`,
                },
              ],
            },
          }
        }
      } catch (error) {
        logger.error("Manual validation error:", error)
        return {
          success: false,
          error: {
            errors: [
              {
                code: 993,
                message: "Failed to validate cookies",
              },
            ],
          },
        }
      }
    } catch (error) {
      logger.error("Cookie validation error:", error)
      return {
        success: false,
        error: {
          errors: [
            {
              code: 993,
              message: "Failed to validate cookies",
            },
          ],
        },
      }
    }
  }
}

/**
 * Standalone function to validate Twitter credentials
 */
export async function validateTwitterCredentials(
  credentials: TwitterCredentials,
  userId: string,
): Promise<ValidationResult> {
  const checker = new TwitterAuthChecker(userId)
  return await checker.validateCredentials(credentials)
}

// Export types for frontend use
export type { TwitterCredentials, TwitterError, ValidationResult, TwitterCookie }
