import { Cookie, CookieJar } from "tough-cookie"
import logger from "@squib/logger"
import { Response as UndiciResponse } from "undici"

/**
 * Update cookies from a response into a cookie jar
 */
export async function updateCookiesFromResponse(
  response: UndiciResponse,
  cookieJar: CookieJar,
): Promise<void> {
  const setCookieHeaders = response.headers.get("set-cookie")
  if (!setCookieHeaders) return

  const cookieStrings = splitCookiesString(setCookieHeaders)

  for (const cookieString of cookieStrings) {
    try {
      const cookie = Cookie.parse(cookieString)
      if (cookie) {
        // Construct proper URL for cookie setting
        const protocol = cookie.secure ? "https" : "http"
        const domain = cookie.domain || ".twitter.com"
        const path = cookie.path || "/"
        const cookieUrl = `${protocol}://${domain.startsWith(".") ? domain.substring(1) : domain}${path}`

        await cookieJar.setCookie(cookie, cookieUrl)
      }
    } catch (error) {
      logger.debug("Failed to parse cookie:", error)
    }
  }
}

/**
 * Split cookie strings more carefully than simple comma split
 */
export function splitCookiesString(setCookieValue: string): string[] {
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
 * Common Twitter API URLs
 */
export const TWITTER_URLS = {
  ONBOARDING_TASK: "https://api.twitter.com/1.1/onboarding/task.json",
  GUEST_ACTIVATE: "https://api.twitter.com/1.1/guest/activate.json",
  VERIFY_CREDENTIALS: "https://api.twitter.com/1.1/account/verify_credentials.json",
  CREATE_TWEET: "https://twitter.com/i/api/graphql/a1p9RWpkYKBjWv_I3WzS-A/CreateTweet",
  UPLOAD_MEDIA: "https://upload.twitter.com/1.1/media/upload.json",
  FAVORITE_TWEET: "https://twitter.com/i/api/graphql/lI07N6Otwv1PhnEgXILM7A/FavoriteTweet",
  CREATE_RETWEET: "https://twitter.com/i/api/graphql/ojPdsZsimiJrUGLR1sjUtA/CreateRetweet",
} as const

/**
 * Common Twitter headers
 */
export const TWITTER_HEADERS = {
  USER_AGENT:
    "Mozilla/5.0 (Linux; Android 11; Nokia G20) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.88 Mobile Safari/537.36",
  AUTH_TYPE: "OAuth2Client",
  ACTIVE_USER: "yes",
  CLIENT_LANGUAGE: "en",
} as const