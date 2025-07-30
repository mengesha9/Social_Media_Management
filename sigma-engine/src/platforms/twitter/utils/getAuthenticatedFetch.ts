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
    requestTls: {
      rejectUnauthorized: false,
    },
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
    logger.debug(`Getting cookies for URL: ${onboardingTaskUrl}`)
    
    // Try to get cookies for different URLs to debug
    const twitterCookies = await authContext.cookieJar.getCookies("https://twitter.com")
    logger.debug(`Cookies for twitter.com: ${twitterCookies.length}`)
    
    const apiCookies = await authContext.cookieJar.getCookies("https://api.twitter.com")
    logger.debug(`Cookies for api.twitter.com: ${apiCookies.length}`)
    
    const cookieString = await authContext.cookieJar.getCookieString(onboardingTaskUrl)
    if (cookieString) {
      headers.set("cookie", cookieString)
      logger.debug(`Set cookie header with ${cookieString.split(';').length} cookies`)
    } else {
      logger.warn("No cookies found for onboardingTaskUrl")
      
      // Fallback: try to manually build cookie string from twitter.com cookies
      if (twitterCookies.length > 0) {
        const manualCookieString = twitterCookies.map(c => `${c.key}=${c.value}`).join("; ")
        headers.set("cookie", manualCookieString)
        logger.warn(`Using fallback cookie string with ${twitterCookies.length} cookies from twitter.com`)
      }
    }

    // Add CSRF token if available
    const cookies = await authContext.cookieJar.getCookies(onboardingTaskUrl)
    logger.debug(`Found ${cookies.length} cookies for onboardingTaskUrl`)
    const csrfCookie = cookies.find((cookie) => cookie.key === "ct0") || 
                       twitterCookies.find((cookie) => cookie.key === "ct0")
    if (csrfCookie) {
      headers.set("x-csrf-token", csrfCookie.value)
      logger.debug("Set CSRF token from cookies")
    } else {
      logger.warn("No CSRF token found in cookies")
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