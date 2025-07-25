import logger from "@squib/logger"
import { CookieJar, Cookie } from "tough-cookie"
import { decryptPassword } from "@squib/encryption"
import { Response as UndiciResponse } from "undici"
import getProxiedFetch from "./utils/getProxiedFetch"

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

interface TwitterCredentials {
  username: string
  password: string
  email: string
}

export class TwitterAuthChecker {
  private cookieJar: CookieJar
  private bearerToken: string = process.env.TWITTER_BEARER_TOKEN!
  private guestToken: string | null = null
  private userId: string

  constructor(userId: string) {
    this.cookieJar = new CookieJar()
    this.userId = userId
  }

  /**
   * Validate Twitter credentials by attempting authentication
   */
  async validateCredentials(credentials: TwitterCredentials): Promise<ValidationResult> {
    try {
      logger.info(`Validating Twitter credentials for user: ${this.userId}`)

      // Initialize guest token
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
    const onboardingTaskUrl = "https://api.twitter.com/1.1/onboarding/task.json"

    if (!this.guestToken) {
      throw new Error("Guest token not available")
    }

    const guestToken = this.guestToken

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
    await this.updateCookiesFromResponse(response)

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
   * Update cookies from a response
   */
  private async updateCookiesFromResponse(response: UndiciResponse): Promise<void> {
    const setCookieHeaders = response.headers.get("set-cookie")
    if (!setCookieHeaders) return

    const cookieStrings = this.splitCookiesString(setCookieHeaders)

    for (const cookieString of cookieStrings) {
      try {
        const cookie = Cookie.parse(cookieString)
        if (cookie) {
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
    const cookies: string[] = []
    let current = ""
    let inQuotes = false

    for (let i = 0; i < setCookieValue.length; i++) {
      const char = setCookieValue[i]

      if (char === '"') {
        inQuotes = !inQuotes
      }

      if (char === "," && !inQuotes) {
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
export type { TwitterCredentials, TwitterError, ValidationResult }
