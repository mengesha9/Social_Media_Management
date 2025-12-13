import logger from "@squib/logger"
import { RedditTokens, RedditUserInfo } from "./types.js"

// Reddit OAuth scopes we need
export const REQUIRED_SCOPES = "identity read submit vote edit subscribe mysubreddits history"

// Security utility to sanitize error responses from Reddit API
function sanitizeErrorResponse(error: any): string {
  // Known safe error messages to show to users
  const safeMappings: Record<string, string> = {
    invalid_request: "Invalid OAuth request parameters",
    invalid_client: "Invalid OAuth client configuration",
    invalid_grant: "Invalid or expired authorization code",
    unsupported_grant_type: "Unsupported OAuth grant type",
    invalid_scope: "Invalid OAuth scope requested",
    unauthorized: "OAuth authentication failed",
    access_denied: "Authorization was denied",
    temporarily_unavailable: "Reddit API is temporarily unavailable",
  }

  // Extract error code safely
  const errorCode = typeof error === "object" && error ? error.error : null

  // Return safe mapped message or generic fallback
  if (errorCode && safeMappings[errorCode]) {
    return safeMappings[errorCode]
  }

  return "OAuth authentication failed"
}

export function generateAuthorizationUrl(
  clientId: string,
  redirectUri: string,
  state: string,
): string {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    state: state,
    redirect_uri: redirectUri,
    duration: "permanent", // Request refresh token
    scope: REQUIRED_SCOPES,
  })

  return `https://www.reddit.com/api/v1/authorize?${params.toString()}`
}

export async function exchangeCodeForTokens(
  clientId: string,
  clientSecret: string,
  redirectUri: string,
  authorizationCode: string,
): Promise<RedditTokens> {
  try {
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64")

    const response = await fetch("https://www.reddit.com/api/v1/access_token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": process.env.REDDIT_USER_AGENT || "Squib/1.0",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: authorizationCode,
        redirect_uri: redirectUri,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      logger.error("Reddit token exchange failed", {
        area: "reddit",
        event: "oauth_token_exchange_failed",
        status: response.status,
        error: errorText,
      })

      let errorData: any = {}
      try {
        errorData = JSON.parse(errorText)
      } catch {
        // If not JSON, use the text as is
      }

      throw new Error(sanitizeErrorResponse(errorData))
    }

    const data = await response.json()

    if (data.error) {
      logger.error("Reddit token exchange error", {
        area: "reddit",
        event: "oauth_token_exchange_error",
        reason: data.error,
      })
      throw new Error(sanitizeErrorResponse(data))
    }

    // Calculate expiration date
    const expiresAt = new Date(Date.now() + data.expires_in * 1000)

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt,
      scope: data.scope,
      tokenType: data.token_type,
    }
  } catch (error) {
    logger.error("Reddit OAuth token exchange error", {
      area: "reddit",
      event: "oauth_token_exchange_throw",
      reason: error instanceof Error ? error.message : String(error),
    })
    if (error instanceof Error) {
      throw error
    }
    throw new Error("Failed to exchange authorization code for tokens")
  }
}

export async function refreshAccessToken(
  clientId: string,
  clientSecret: string,
  refreshToken: string,
): Promise<RedditTokens> {
  try {
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64")

    const response = await fetch("https://www.reddit.com/api/v1/access_token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": process.env.REDDIT_USER_AGENT || "Squib/1.0",
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      logger.error("Reddit token refresh failed", {
        area: "reddit",
        event: "oauth_token_refresh_failed",
        status: response.status,
        error: errorText,
      })

      let errorData: any = {}
      try {
        errorData = JSON.parse(errorText)
      } catch {
        // If not JSON, use the text as is
      }

      throw new Error(sanitizeErrorResponse(errorData))
    }

    const data = await response.json()

    if (data.error) {
      logger.error("Reddit token refresh error", {
        area: "reddit",
        event: "oauth_token_refresh_error",
        reason: data.error,
      })
      throw new Error(sanitizeErrorResponse(data))
    }

    // Calculate expiration date
    const expiresAt = new Date(Date.now() + data.expires_in * 1000)

    return {
      accessToken: data.access_token,
      refreshToken: refreshToken, // Reddit doesn't return a new refresh token
      expiresAt,
      scope: data.scope,
      tokenType: data.token_type,
    }
  } catch (error) {
    logger.error("Reddit OAuth token refresh error", {
      area: "reddit",
      event: "oauth_token_refresh_throw",
      reason: error instanceof Error ? error.message : String(error),
    })
    if (error instanceof Error) {
      throw error
    }
    throw new Error("Failed to refresh access token")
  }
}

export async function getUserInfo(accessToken: string): Promise<RedditUserInfo> {
  try {
    const response = await fetch("https://oauth.reddit.com/api/v1/me", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": process.env.REDDIT_USER_AGENT || "Squib/1.0",
      },
    })

    if (!response.ok) {
      const errorText = await response.text()
      logger.error("Reddit user info fetch failed", {
        area: "reddit",
        event: "oauth_me_failed",
        status: response.status,
        error: errorText,
      })
      throw new Error("Failed to fetch user information")
    }

    const data = await response.json()

    return {
      id: data.id,
      name: data.name,
      iconImg: data.icon_img || "",
      linkKarma: data.link_karma || 0,
      commentKarma: data.comment_karma || 0,
      totalKarma: data.total_karma || 0,
      created: data.created || 0,
      isGold: data.is_gold || false,
      isMod: data.is_mod || false,
      hasVerifiedEmail: data.has_verified_email || false,
      subreddit: data.subreddit
        ? {
            displayName: data.subreddit.display_name,
            publicDescription: data.subreddit.public_description,
            subscribers: data.subreddit.subscribers,
          }
        : undefined,
    }
  } catch (error) {
    logger.error("Reddit user info error", {
      area: "reddit",
      event: "oauth_me_throw",
      reason: error instanceof Error ? error.message : String(error),
    })
    if (error instanceof Error) {
      throw error
    }
    throw new Error("Failed to get user information")
  }
}
