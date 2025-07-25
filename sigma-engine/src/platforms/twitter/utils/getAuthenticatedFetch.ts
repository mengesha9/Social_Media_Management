import logger from "@squib/logger"
import {
  fetch as undiciFetch,
  RequestInfo as UndiciRequestInfo,
  RequestInit as UndiciRequestInit,
  Response as UndiciResponse,
  Headers as UndiciHeaders,
  ProxyAgent,
} from "undici"
import { CookieJar } from "tough-cookie"
import { AgentProxyConfig } from "../../../utils/getAgentProxy"

export interface AuthenticationContext {
  bearerToken: string
  cookieJar?: CookieJar
  guestToken?: string | null
}

export interface AuthenticatedFetchOptions {
  proxyConfig?: AgentProxyConfig
  authContext: AuthenticationContext
}

/**
 * Create a proxied fetch function based on proxy configuration
 */
export function createProxiedFetch(proxyConfig?: AgentProxyConfig): typeof undiciFetch {
  if (!proxyConfig?.enabled || !proxyConfig.proxyUrl) {
    return undiciFetch
  }

  const dispatcher = new ProxyAgent({
    uri: proxyConfig.proxyUrl,
  })

  return (input: UndiciRequestInfo, init?: UndiciRequestInit) => {
    return undiciFetch(input, {
      ...init,
      dispatcher: dispatcher,
    })
  }
}

/**
 * Install standard Twitter authentication headers
 */
export async function installAuthHeaders(
  headers: UndiciHeaders,
  authContext: AuthenticationContext,
): Promise<void> {
  const onboardingTaskUrl = "https://api.twitter.com/1.1/onboarding/task.json"

  // Set standard headers
  headers.set("authorization", `Bearer ${authContext.bearerToken}`)
  headers.set(
    "User-Agent",
    "Mozilla/5.0 (Linux; Android 11; Nokia G20) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.88 Mobile Safari/537.36",
  )
  headers.set("x-twitter-auth-type", "OAuth2Client")
  headers.set("x-twitter-active-user", "yes")
  headers.set("x-twitter-client-language", "en")

  // Add cookies if cookie jar is provided
  if (authContext.cookieJar) {
    const cookieString = await authContext.cookieJar.getCookieString(onboardingTaskUrl)
    if (cookieString) {
      headers.set("cookie", cookieString)
    }

    // Add CSRF token if available
    const cookies = await authContext.cookieJar.getCookies(onboardingTaskUrl)
    const csrfCookie = cookies.find((cookie) => cookie.key === "ct0")
    if (csrfCookie) {
      headers.set("x-csrf-token", csrfCookie.value)
    }
  }

  // Add guest token if available
  if (authContext.guestToken) {
    headers.set("x-guest-token", authContext.guestToken)
  }

  logger.debug("Authentication headers installed")
}

/**
 * Create an authenticated fetch function that automatically includes auth headers
 */
export function getAuthenticatedFetch(
  options: AuthenticatedFetchOptions,
): (input: UndiciRequestInfo, init?: UndiciRequestInit) => Promise<UndiciResponse> {
  const proxiedFetch = createProxiedFetch(options.proxyConfig)

  return async (input: UndiciRequestInfo, init?: UndiciRequestInit): Promise<UndiciResponse> => {
    const headers = new UndiciHeaders(init?.headers)
    await installAuthHeaders(headers, options.authContext)

    return proxiedFetch(input, {
      ...init,
      headers: headers as any,
    })
  }
}

/**
 * Validate bearer token from environment
 */
export function validateBearerToken(): string {
  const token = process.env.TWITTER_BEARER_TOKEN
  if (!token || token.trim() === "") {
    throw new Error("TWITTER_BEARER_TOKEN environment variable is not set or empty")
  }
  return token
}