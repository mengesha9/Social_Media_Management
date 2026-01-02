import { refreshAccessToken } from "./oauth-flow"
import { EndpointRateLimitManager } from "./rate-limit/EndpointRateLimitManager"
import { TwitterEndpoint } from "./rate-limit/endpoint-config"
import { parseRateLimitHeaders } from "./rate-limit/utils"
import {
  CreateTweetResponse,
  FollowResponse,
  LikeResponse,
  TimelineResponse,
  TwitterCredentialsOAuth,
  UnfollowResponse,
  createTweetResponseSchema,
  followResponseSchema,
  likeResponseSchema,
  timelineResponseSchema,
  unfollowResponseSchema,
} from "./types"

// Security utility to redact sensitive tokens in logs
function redactToken(token: string | undefined): string {
  if (!token) return "undefined"
  if (token.length <= 8) return "[REDACTED]"
  return `${token.substring(0, 4)}...[REDACTED]...${token.substring(token.length - 4)}`
}

export class TwitterRateLimitError extends Error {
  constructor(
    message: string,
    public readonly resetAt?: number,
  ) {
    super(message)
    this.name = "TwitterRateLimitError"
  }
}

export class TwitterOAuthClient {
  private accessToken: string
  private refreshToken?: string
  private expiresAt: Date
  private clientId: string
  private clientSecret: string
  private userId: string
  private endpointRateLimiter: EndpointRateLimitManager
  private onTokenRefresh?: (tokens: {
    accessToken: string
    refreshToken?: string
    expiresAt: Date
  }) => Promise<void>
  private onAuthFailure?: (error: Error) => Promise<void>
  private refreshPromise?: Promise<void>

  constructor(
    credentials: TwitterCredentialsOAuth,
    clientSecret: string,
    credentialsId: string,
    onTokenRefresh?: (tokens: {
      accessToken: string
      refreshToken?: string
      expiresAt: Date
    }) => Promise<void>,
    onAuthFailure?: (error: Error) => Promise<void>,
  ) {
    this.accessToken = credentials.oauthData.accessToken
    this.refreshToken = credentials.oauthData.refreshToken
    this.expiresAt =
      credentials.oauthData.expiresAt instanceof Date
        ? credentials.oauthData.expiresAt
        : new Date(credentials.oauthData.expiresAt)
    this.clientId = credentials.oauthData.clientId
    this.clientSecret = clientSecret
    this.userId = credentials.oauthData.userId
    this.endpointRateLimiter = new EndpointRateLimitManager(credentialsId)
    this.onTokenRefresh = onTokenRefresh
    this.onAuthFailure = onAuthFailure

    this.endpointRateLimiter.loadUsageFromDatabase().catch((error: Error) => {
      console.error("Failed to load endpoint usage from database:", error)
    })

    console.log("🔧 OAuth client initialized:", {
      credentialsId,
      hasAccessToken: !!this.accessToken,
      hasRefreshToken: !!this.refreshToken,
      expiresAt: this.expiresAt.toISOString(),
      expiresAtType: typeof this.expiresAt,
      isExpired: this.expiresAt <= new Date(),
    })
  }

  async getLastTweetAtForUsers(
    userIds: string[],
    perUserMax: number = 1,
  ): Promise<Map<string, Date | undefined>> {
    const result = new Map<string, Date | undefined>()
    const ids = Array.from(new Set(userIds.filter((id) => /^\d+$/.test(String(id)))))
    if (ids.length === 0) return result

    // Conservative chunking to avoid hammering the API
    for (const userId of ids) {
      try {
        const params = new URLSearchParams({
          max_results: String(Math.max(1, Math.min(perUserMax, 5))),
          "tweet.fields": "created_at",
          exclude: "replies,retweets",
        })
        const url = `https://api.twitter.com/2/users/${userId}/tweets?${params.toString()}`
        const { response, data } = await this.makeAuthenticatedRequest(url, {
          method: "GET",
        })

        if (!response.ok) {
          if (response.status === 429) {
            const resetHeader = response.headers.get("x-rate-limit-reset")
            const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
            const resetAt =
              resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
                ? resetEpochSeconds * 1000
                : undefined
            throw new TwitterRateLimitError(
              `Timeline fetch rate-limited for user ${userId}`,
              resetAt,
            )
          }
          // If error, set undefined and continue
          result.set(userId, undefined)
          continue
        }

        const tweets = Array.isArray(data?.data) ? data.data : []
        if (tweets.length === 0) {
          result.set(userId, undefined)
        } else {
          const mostRecent = tweets[0]
          const createdAt =
            typeof mostRecent?.created_at === "string" ? new Date(mostRecent.created_at) : undefined
          result.set(userId, createdAt)
        }
      } catch (err) {
        if (err instanceof TwitterRateLimitError) {
          throw err
        }
        // Swallow non-rate-limit errors per user
        result.set(userId, undefined)
      }
    }

    return result
  }

  async ensureValidToken(): Promise<void> {
    const now = new Date()
    const timeUntilExpiry = this.expiresAt.getTime() - now.getTime()

    // Token validation check (debug only)
    if (process.env.NODE_ENV === "development" && process.env.OAUTH_DEBUG === "true") {
      console.log("🔍 Token validation check:", {
        expiresAt: this.expiresAt.toISOString(),
        now: now.toISOString(),
        timeUntilExpiryMs: timeUntilExpiry,
        isExpired: timeUntilExpiry <= 0,
        hasRefreshToken: !!this.refreshToken,
      })
    }

    if (this.expiresAt <= now) {
      if (!this.refreshToken) {
        const error = new Error("Token expired and no refresh token available")
        console.error("🚨 OAuth tokens are completely invalid - no refresh token available")

        if (this.onAuthFailure) {
          console.log("🔄 Calling onAuthFailure callback for expired token without refresh...")
          try {
            await this.onAuthFailure(error)
            console.log("✅ onAuthFailure callback completed successfully")
          } catch (callbackError) {
            console.error("❌ Failed to handle auth failure:", callbackError)
          }
        } else {
          console.error("❌ No onAuthFailure callback available!")
        }

        throw error
      }
      console.log("🔄 Refreshing expired token...")
      await this.refreshAccessTokenInternal()
    } else if (process.env.NODE_ENV === "development" && process.env.OAUTH_DEBUG === "true") {
      console.log("✅ Token is still valid")
    }
  }

  async refreshAccessTokenInternal(): Promise<void> {
    // CRITICAL FIX: Prevent concurrent refresh attempts to avoid violating Twitter's one-time refresh token rule
    if (this.refreshPromise) {
      console.log("🔄 Refresh already in progress - waiting for existing refresh to complete...")
      return await this.refreshPromise
    }

    // Create the refresh promise and store it
    this.refreshPromise = this.performTokenRefresh()

    try {
      await this.refreshPromise
    } finally {
      // Clear the promise when done (success or failure)
      this.refreshPromise = undefined
    }
  }

  private async performTokenRefresh(): Promise<void> {
    try {
      console.log("🔄 Attempting to refresh token with:", {
        clientId: this.clientId,
        hasRefreshToken: !!this.refreshToken,
        refreshToken: redactToken(this.refreshToken),
        refreshTokenLength: this.refreshToken?.length,
      })

      const tokens = await refreshAccessToken(this.clientId, this.clientSecret, this.refreshToken!)

      console.log("🔄 Token refresh response:", {
        hasAccessToken: !!tokens.access_token,
        hasRefreshToken: !!tokens.refresh_token,
        expiresIn: tokens.expires_in,
        newRefreshToken: redactToken(tokens.refresh_token),
        newRefreshTokenLength: tokens.refresh_token?.length,
      })

      // Update tokens
      const oldRefreshToken = this.refreshToken
      this.accessToken = tokens.access_token
      if (tokens.refresh_token) {
        this.refreshToken = tokens.refresh_token
        console.log("🔄 Refresh token updated:", {
          oldToken: redactToken(oldRefreshToken),
          newToken: redactToken(this.refreshToken),
          tokensAreDifferent: oldRefreshToken !== this.refreshToken,
        })
      } else {
        console.log("⚠️ No new refresh token provided in response")
      }
      this.expiresAt = new Date(Date.now() + tokens.expires_in * 1000)

      console.log("✅ Token refresh successful:", {
        newExpiresAt: this.expiresAt.toISOString(),
        timeUntilExpiry: this.expiresAt.getTime() - Date.now(),
      })

      // Notify caller about token refresh
      if (this.onTokenRefresh) {
        console.log("🔄 Calling token refresh callback...")
        await this.onTokenRefresh({
          accessToken: this.accessToken,
          refreshToken: this.refreshToken,
          expiresAt: this.expiresAt,
        })
        console.log("✅ Token refresh callback completed")
      } else {
        console.log("⚠️ No token refresh callback provided")
      }
    } catch (error) {
      console.error("❌ Token refresh failed:", error)
      console.error("❌ Token refresh error details:", {
        message: error instanceof Error ? error.message : "Unknown error",
        refreshTokenProvided: !!this.refreshToken,
        clientIdProvided: !!this.clientId,
        clientSecretProvided: !!this.clientSecret,
      })

      // Check if this is an invalid token error that requires re-authentication
      const errorMessage = error instanceof Error ? error.message : ""
      const lowerErrorMessage = errorMessage.toLowerCase()

      // ONLY actual authentication errors that require re-authentication
      // Removed broad patterns like "unauthorized", "forbidden", "access denied" that could be temporary
      const oauthFailurePatterns = [
        "invalid_token",
        "token_expired",
        "invalid_grant",
        "invalid_client",
        "token_revoked",
        "authorization_revoked",
        "refresh_token_expired",
        "invalid_request",
        "invalid oauth request parameters",
        "value passed for the token was invalid",
      ]

      const requiresReauth = oauthFailurePatterns.some((pattern) =>
        lowerErrorMessage.includes(pattern),
      )

      console.log("🔍 Checking if error requires re-authentication:", {
        errorMessage,
        lowerErrorMessage,
        requiresReauth,
        matchedPatterns: oauthFailurePatterns.filter((pattern) =>
          lowerErrorMessage.includes(pattern),
        ),
        hasOnAuthFailure: !!this.onAuthFailure,
      })

      if (requiresReauth) {
        console.error("🚨 OAuth tokens are completely invalid - re-authentication required")
        if (this.onAuthFailure) {
          console.log("🔄 Calling onAuthFailure callback...")
          try {
            await this.onAuthFailure(
              error instanceof Error ? error : new Error("OAuth authentication failed"),
            )
            console.log("✅ onAuthFailure callback completed successfully")
          } catch (callbackError) {
            console.error("❌ Failed to handle auth failure:", callbackError)
          }
        } else {
          console.error("❌ No onAuthFailure callback available!")
        }
      } else {
        console.log("ℹ️ Error does not require re-authentication, skipping callback")
      }

      throw error
    }
  }

  /**
   * Centralized authenticated request method with automatic refresh-and-retry
   */
  private async makeAuthenticatedRequest<T = any>(
    url: string,
    options: RequestInit,
    retryCount: number = 0,
  ): Promise<{ response: Response; data: T }> {
    await this.ensureValidToken()

    const response = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${this.accessToken}`,
      },
    })

    // If 401/403 and we haven't tried refresh yet, attempt refresh-and-retry
    if ((response.status === 401 || response.status === 403) && retryCount === 0) {
      console.log(`🔄 Received ${response.status} error - attempting token refresh and retry...`, {
        url,
        method: options.method,
        status: response.status,
      })

      try {
        // Try to refresh the token (uses concurrency control)
        await this.refreshAccessTokenInternal()
        console.log("✅ Token refresh successful - retrying original request")

        // Retry the original request with new token (increment retry count to prevent infinite loop)
        return await this.makeAuthenticatedRequest(url, options, retryCount + 1)
      } catch (refreshError) {
        console.error("❌ Token refresh failed:", refreshError)

        // Only trigger auth failure for confirmed token issues
        if (this.isActualAuthFailure(refreshError)) {
          if (this.onAuthFailure) {
            await this.onAuthFailure(refreshError as Error)
          }
          throw refreshError
        }
        // If not auth failure, fall through to return original error response
        console.log("⚠️ Refresh failed but not due to auth - returning original error response")
      }
    }

    const data = await response.json()
    return { response, data }
  }

  /**
   * Determines if an error is an actual authentication failure requiring re-auth
   */
  private isActualAuthFailure(error: any): boolean {
    const errorMessage = (error?.message || "").toLowerCase()
    return [
      "invalid_token",
      "token_expired",
      "invalid_grant",
      "invalid_client",
      "token_revoked",
      "authorization_revoked",
    ].some((pattern) => errorMessage.includes(pattern))
  }

  async createTweet(
    text: string,
    mediaIds?: string[],
    replyToTweetId?: string,
    quoteTweetId?: string,
  ): Promise<CreateTweetResponse> {
    const quotaCheck = await this.endpointRateLimiter.checkQuota(TwitterEndpoint.CREATE_TWEET)

    if (!quotaCheck.allowed) {
      throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
    }

    const tweetData: any = { text }

    if (mediaIds && mediaIds.length > 0) {
      tweetData.media = {
        media_ids: mediaIds,
      }
    }

    if (replyToTweetId) {
      tweetData.reply = {
        in_reply_to_tweet_id: replyToTweetId,
      }
    }

    if (quoteTweetId) {
      tweetData.quote_tweet_id = quoteTweetId
    }

    console.log("🐦 Creating tweet:", {
      endpoint: "https://api.twitter.com/2/tweets",
      hasText: !!tweetData.text,
      hasMedia: !!tweetData.media?.media_ids?.length,
      hasReply: !!tweetData.reply,
      hasQuote: !!tweetData.quote,
      token: redactToken(this.accessToken),
    })

    const { response, data } = await this.makeAuthenticatedRequest(
      "https://api.twitter.com/2/tweets",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(tweetData),
      },
    )

    console.log("🐦 Tweet creation response:", {
      status: response.status,
      ok: response.ok,
      data: data,
    })

    if (!response.ok) {
      if (response.status === 429) {
        // Sync rate limit headers from 429 response
        const rateLimitInfo = parseRateLimitHeaders(response.headers)
        if (rateLimitInfo) {
          await this.endpointRateLimiter.updateFromRateLimitHeaders(
            TwitterEndpoint.CREATE_TWEET,
            rateLimitInfo,
          )
        }

        const resetHeader = response.headers.get("x-rate-limit-reset")
        const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
        const resetAt =
          resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
            ? resetEpochSeconds * 1000
            : undefined

        throw new TwitterRateLimitError(
          `Create tweet failed: ${response.status} - ${data.detail || data.title || data.error || JSON.stringify(data)}`,
          resetAt,
        )
      }

      throw new Error(
        `Create tweet failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
      )
    }

    // Only sync rate limits and increment quota on successful requests
    const rateLimitInfo = parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      await this.endpointRateLimiter.updateFromRateLimitHeaders(
        TwitterEndpoint.CREATE_TWEET,
        rateLimitInfo,
      )
    }

    await this.endpointRateLimiter.incrementQuota(TwitterEndpoint.CREATE_TWEET)

    return createTweetResponseSchema.parse(data)
  }

  async likeTweet(tweetId: string): Promise<LikeResponse> {
    const quotaCheck = await this.endpointRateLimiter.checkQuota(TwitterEndpoint.LIKE_TWEET)

    if (!quotaCheck.allowed) {
      throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
    }

    console.log("🤍 Attempting to like tweet:", { tweetId })

    const { response, data } = await this.makeAuthenticatedRequest(
      `https://api.twitter.com/2/users/${this.userId}/likes`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tweet_id: tweetId,
        }),
      },
    )

    console.log("🤍 Like tweet response:", {
      status: response.status,
      ok: response.ok,
      data: data,
    })

    if (!response.ok) {
      if (response.status === 429) {
        const rateLimitInfo = parseRateLimitHeaders(response.headers)
        if (rateLimitInfo) {
          await this.endpointRateLimiter.updateFromRateLimitHeaders(
            TwitterEndpoint.LIKE_TWEET,
            rateLimitInfo,
          )
        }

        const resetHeader = response.headers.get("x-rate-limit-reset")
        const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
        const resetAt =
          resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
            ? resetEpochSeconds * 1000
            : undefined

        throw new TwitterRateLimitError(
          `Like tweet failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
          resetAt,
        )
      }

      throw new Error(
        `Like tweet failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
      )
    }

    const rateLimitInfo = parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      await this.endpointRateLimiter.updateFromRateLimitHeaders(
        TwitterEndpoint.LIKE_TWEET,
        rateLimitInfo,
      )
    }

    await this.endpointRateLimiter.incrementQuota(TwitterEndpoint.LIKE_TWEET)

    console.log("✅ Successfully liked tweet:", { tweetId })
    return likeResponseSchema.parse(data)
  }

  async unlikeTweet(tweetId: string): Promise<LikeResponse> {
    const quotaCheck = await this.endpointRateLimiter.checkQuota(TwitterEndpoint.UNLIKE_TWEET)

    if (!quotaCheck.allowed) {
      throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
    }

    const { response, data } = await this.makeAuthenticatedRequest(
      `https://api.twitter.com/2/users/${this.userId}/likes/${tweetId}`,
      {
        method: "DELETE",
      },
    )

    if (!response.ok) {
      if (response.status === 429) {
        const rateLimitInfo = parseRateLimitHeaders(response.headers)
        if (rateLimitInfo) {
          await this.endpointRateLimiter.updateFromRateLimitHeaders(
            TwitterEndpoint.UNLIKE_TWEET,
            rateLimitInfo,
          )
        }

        const resetHeader = response.headers.get("x-rate-limit-reset")
        const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
        const resetAt =
          resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
            ? resetEpochSeconds * 1000
            : undefined

        throw new TwitterRateLimitError(
          `Unlike tweet failed: ${response.status} - ${data.detail || data.error || "Unknown error"}`,
          resetAt,
        )
      }

      throw new Error(`Unlike tweet failed: ${data.detail || data.error || "Unknown error"}`)
    }

    const rateLimitInfo = parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      await this.endpointRateLimiter.updateFromRateLimitHeaders(
        TwitterEndpoint.UNLIKE_TWEET,
        rateLimitInfo,
      )
    }

    await this.endpointRateLimiter.incrementQuota(TwitterEndpoint.UNLIKE_TWEET)

    return likeResponseSchema.parse(data)
  }

  /**
   * Follow a user on Twitter
   * @param targetUserId - The Twitter user ID to follow
   * @returns FollowResponse with following status
   *
   * Rate Limit: 50 requests per 15 minutes (400 per day max)
   * Docs: https://developer.twitter.com/en/docs/twitter-api/users/follows/api-reference/post-users-source_user_id-following
   */
  async followUser(targetUserId: string): Promise<FollowResponse> {
    const quotaCheck = await this.endpointRateLimiter.checkQuota(TwitterEndpoint.FOLLOW_USER)

    if (!quotaCheck.allowed) {
      throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
    }

    console.log("👥 Attempting to follow user:", { targetUserId })

    const { response, data } = await this.makeAuthenticatedRequest(
      `https://api.twitter.com/2/users/${this.userId}/following`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          target_user_id: targetUserId,
        }),
      },
    )

    console.log("👥 Follow user response:", {
      status: response.status,
      ok: response.ok,
      data: data,
      headers: Object.fromEntries(response.headers.entries()),
    })

    if (!response.ok) {
      if (response.status === 429) {
        const rateLimitInfo = parseRateLimitHeaders(response.headers)
        if (rateLimitInfo) {
          await this.endpointRateLimiter.updateFromRateLimitHeaders(
            TwitterEndpoint.FOLLOW_USER,
            rateLimitInfo,
          )
        }

        const resetHeader = response.headers.get("x-rate-limit-reset")
        const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
        const resetAt =
          resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
            ? resetEpochSeconds * 1000
            : undefined

        throw new TwitterRateLimitError(
          `Follow user failed: ${response.status} - ${data.detail || data.title || data.error || JSON.stringify(data)}`,
          resetAt,
        )
      }

      if (response.status === 403) {
        console.error("❌ 403 Forbidden - Detailed error info:", {
          targetUserId,
          errorDetail: data.detail,
          errorTitle: data.title,
          errorType: data.type,
          fullError: JSON.stringify(data, null, 2),
          authenticatingUserId: this.userId,
          hasValidToken: !!this.accessToken,
          tokenExpiresAt: this.expiresAt.toISOString(),
        })
      }
      throw new Error(
        `Follow user failed: ${response.status} - ${data.detail || data.title || data.error || JSON.stringify(data)}`,
      )
    }

    const rateLimitInfo = parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      await this.endpointRateLimiter.updateFromRateLimitHeaders(
        TwitterEndpoint.FOLLOW_USER,
        rateLimitInfo,
      )
    }

    await this.endpointRateLimiter.incrementQuota(TwitterEndpoint.FOLLOW_USER)

    console.log("✅ Successfully followed user:", { targetUserId })
    return followResponseSchema.parse(data)
  }

  /**
   * Unfollow a user on Twitter
   * @param targetUserId - The Twitter user ID to unfollow
   * @returns UnfollowResponse with following status
   *
   * Rate Limit: 50 requests per 15 minutes (400 per day max)
   * Docs: https://developer.twitter.com/en/docs/twitter-api/users/follows/api-reference/delete-users-source_user_id-following
   */
  async unfollowUser(targetUserId: string): Promise<UnfollowResponse> {
    const quotaCheck = await this.endpointRateLimiter.checkQuota(TwitterEndpoint.UNFOLLOW_USER)

    if (!quotaCheck.allowed) {
      throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
    }

    console.log("👋 Attempting to unfollow user:", { targetUserId })

    const { response, data } = await this.makeAuthenticatedRequest(
      `https://api.twitter.com/2/users/${this.userId}/following/${targetUserId}`,
      {
        method: "DELETE",
      },
    )

    console.log("👋 Unfollow user response:", {
      status: response.status,
      ok: response.ok,
      data: data,
    })

    if (!response.ok) {
      if (response.status === 429) {
        const rateLimitInfo = parseRateLimitHeaders(response.headers)
        if (rateLimitInfo) {
          await this.endpointRateLimiter.updateFromRateLimitHeaders(
            TwitterEndpoint.UNFOLLOW_USER,
            rateLimitInfo,
          )
        }

        const resetHeader = response.headers.get("x-rate-limit-reset")
        const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
        const resetAt =
          resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
            ? resetEpochSeconds * 1000
            : undefined

        throw new TwitterRateLimitError(
          `Unfollow user failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
          resetAt,
        )
      }

      throw new Error(
        `Unfollow user failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
      )
    }

    const rateLimitInfo = parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      await this.endpointRateLimiter.updateFromRateLimitHeaders(
        TwitterEndpoint.UNFOLLOW_USER,
        rateLimitInfo,
      )
    }

    await this.endpointRateLimiter.incrementQuota(TwitterEndpoint.UNFOLLOW_USER)

    console.log("✅ Successfully unfollowed user:", { targetUserId })
    return unfollowResponseSchema.parse(data)
  }

  async retweet(tweetId: string): Promise<any> {
    const quotaCheck = await this.endpointRateLimiter.checkQuota(TwitterEndpoint.RETWEET)

    if (!quotaCheck.allowed) {
      throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
    }

    const { response, data } = await this.makeAuthenticatedRequest(
      `https://api.twitter.com/2/users/${this.userId}/retweets`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tweet_id: tweetId,
        }),
      },
    )

    if (!response.ok) {
      if (response.status === 429) {
        const rateLimitInfo = parseRateLimitHeaders(response.headers)
        if (rateLimitInfo) {
          await this.endpointRateLimiter.updateFromRateLimitHeaders(
            TwitterEndpoint.RETWEET,
            rateLimitInfo,
          )
        }

        const resetHeader = response.headers.get("x-rate-limit-reset")
        const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
        const resetAt =
          resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
            ? resetEpochSeconds * 1000
            : undefined

        throw new TwitterRateLimitError(
          `Retweet failed: ${response.status} - ${data.detail || data.title || data.error || JSON.stringify(data)}`,
          resetAt,
        )
      }

      throw new Error(`Retweet failed: ${data.detail || data.error || "Unknown error"}`)
    }

    const rateLimitInfo = parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      await this.endpointRateLimiter.updateFromRateLimitHeaders(
        TwitterEndpoint.RETWEET,
        rateLimitInfo,
      )
    }

    await this.endpointRateLimiter.incrementQuota(TwitterEndpoint.RETWEET)

    return data
  }

  async unretweet(tweetId: string): Promise<any> {
    const quotaCheck = await this.endpointRateLimiter.checkQuota(TwitterEndpoint.UNRETWEET)

    if (!quotaCheck.allowed) {
      throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
    }

    const { response, data } = await this.makeAuthenticatedRequest(
      `https://api.twitter.com/2/users/${this.userId}/retweets/${tweetId}`,
      {
        method: "DELETE",
      },
    )

    if (!response.ok) {
      if (response.status === 429) {
        const rateLimitInfo = parseRateLimitHeaders(response.headers)
        if (rateLimitInfo) {
          await this.endpointRateLimiter.updateFromRateLimitHeaders(
            TwitterEndpoint.UNRETWEET,
            rateLimitInfo,
          )
        }

        const resetHeader = response.headers.get("x-rate-limit-reset")
        const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
        const resetAt =
          resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
            ? resetEpochSeconds * 1000
            : undefined

        throw new TwitterRateLimitError(
          `Unretweet failed: ${response.status} - ${data.detail || data.title || data.error || JSON.stringify(data)}`,
          resetAt,
        )
      }

      throw new Error(`Unretweet failed: ${data.detail || data.error || "Unknown error"}`)
    }

    const rateLimitInfo = parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      await this.endpointRateLimiter.updateFromRateLimitHeaders(
        TwitterEndpoint.UNRETWEET,
        rateLimitInfo,
      )
    }

    await this.endpointRateLimiter.incrementQuota(TwitterEndpoint.UNRETWEET)

    return data
  }

  async getHomeTimeline(
    maxResults: number = 10,
    paginationToken?: string,
  ): Promise<TimelineResponse> {
    const quotaCheck = await this.endpointRateLimiter.checkQuota(TwitterEndpoint.GET_HOME_TIMELINE)

    if (!quotaCheck.allowed) {
      throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
    }

    const params = new URLSearchParams({
      max_results: maxResults.toString(),
      "tweet.fields": "created_at,author_id,public_metrics,conversation_id,lang",
      "user.fields": "username,name,profile_image_url",
      expansions: "author_id",
    })

    if (paginationToken) {
      params.append("pagination_token", paginationToken)
    }

    const timelineUrl = `https://api.twitter.com/2/users/${this.userId}/timelines/reverse_chronological?${params}`

    // Timeline fetch details (debug only)
    if (process.env.NODE_ENV === "development" && process.env.OAUTH_DEBUG === "true") {
      console.log("📱 Fetching home timeline:", {
        userId: this.userId,
        url: timelineUrl,
        token: redactToken(this.accessToken),
      })
    }

    const { response, data } = await this.makeAuthenticatedRequest(timelineUrl, {
      method: "GET",
    })

    // Timeline fetch response (debug only)
    if (process.env.NODE_ENV === "development" && process.env.OAUTH_DEBUG === "true") {
      console.log("📱 Timeline fetch response:", {
        status: response.status,
        ok: response.ok,
        dataKeys: Object.keys(data || {}),
        hasData: !!data?.data?.length,
        tweetCount: data?.data?.length || 0,
      })
    }

    if (!response.ok) {
      console.error("📱 Timeline fetch failed:", data)

      if (response.status === 429) {
        // Sync rate limit headers from 429 response
        const rateLimitInfo = parseRateLimitHeaders(response.headers)
        if (rateLimitInfo) {
          await this.endpointRateLimiter.updateFromRateLimitHeaders(
            TwitterEndpoint.GET_HOME_TIMELINE,
            rateLimitInfo,
          )
        }

        const resetHeader = response.headers.get("x-rate-limit-reset")
        const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
        const resetAt =
          resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
            ? resetEpochSeconds * 1000
            : undefined

        throw new TwitterRateLimitError(
          `Get home timeline failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
          resetAt,
        )
      }

      throw new Error(
        `Get home timeline failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
      )
    }
    const rateLimitInfo = parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      await this.endpointRateLimiter.updateFromRateLimitHeaders(
        TwitterEndpoint.GET_HOME_TIMELINE,
        rateLimitInfo,
      )
    }

    await this.endpointRateLimiter.incrementQuota(TwitterEndpoint.GET_HOME_TIMELINE)

    return timelineResponseSchema.parse({
      ...data,
      rateLimit: rateLimitInfo
        ? {
            remaining: rateLimitInfo.remaining,
            limit: rateLimitInfo.limit,
            reset: rateLimitInfo.reset.getTime(),
          }
        : undefined,
    })
  }

  /**
   * Fetch follower IDs for the authenticated user (used for follow-back detection)
   */
  async getFollowerIds(limit: number = 1000): Promise<string[]> {
    const followerIds: string[] = []
    const maxLimit = Math.max(1, Math.min(limit, 3000)) // safety cap

    let nextToken: string | undefined

    while (followerIds.length < maxLimit) {
      const remaining = maxLimit - followerIds.length
      const maxResults = Math.min(remaining, 1000) // Twitter API max per request

      const params = new URLSearchParams({
        max_results: maxResults.toString(),
      })

      if (nextToken) {
        params.set("pagination_token", nextToken)
      }

      const url = `https://api.twitter.com/2/users/${this.userId}/followers?${params.toString()}`

      const { response, data } = await this.makeAuthenticatedRequest(url, {
        method: "GET",
      })

      if (!response.ok) {
        throw new Error(
          `Failed to fetch followers: ${response.status} - ${
            data.detail || data.error || JSON.stringify(data)
          }`,
        )
      }

      const ids =
        Array.isArray(data?.data) && data.data.length > 0
          ? data.data
              .map((user: any) => user.id)
              .filter((id: unknown): id is string => typeof id === "string" && id.length > 0)
          : []

      followerIds.push(...ids)

      nextToken = data?.meta?.next_token

      if (!nextToken) {
        break
      }
    }

    return followerIds
  }

  async getFollowersForUser(
    targetUserId: string,
    limit: number = 200,
  ): Promise<
    Array<{
      userId: string
      username: string
      name: string
      bio: string
      profileImageUrl?: string
      followerCount: number
      followingCount: number
      tweetCount: number
      isVerified: boolean
      accountCreatedAt?: Date
    }>
  > {
    const followers: Array<{
      userId: string
      username: string
      name: string
      bio: string
      profileImageUrl?: string
      followerCount: number
      followingCount: number
      tweetCount: number
      isVerified: boolean
      accountCreatedAt?: Date
    }> = []

    const maxLimit = Math.max(1, Math.min(limit, 1000))
    let nextToken: string | undefined

    while (followers.length < maxLimit) {
      const quotaCheck = await this.endpointRateLimiter.checkQuota(TwitterEndpoint.GET_FOLLOWERS)

      if (!quotaCheck.allowed) {
        throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
      }

      const remaining = maxLimit - followers.length
      const maxResults = Math.min(remaining, 1000)

      const params = new URLSearchParams({
        max_results: maxResults.toString(),
        "user.fields": "description,public_metrics,verified,profile_image_url,created_at",
      })

      if (nextToken) {
        params.set("pagination_token", nextToken)
      }

      const url = `https://api.twitter.com/2/users/${targetUserId}/followers?${params.toString()}`

      const { response, data } = await this.makeAuthenticatedRequest(url, {
        method: "GET",
      })

      if (!response.ok) {
        if (response.status === 429) {
          const rateLimitInfo = parseRateLimitHeaders(response.headers)
          if (rateLimitInfo) {
            await this.endpointRateLimiter.updateFromRateLimitHeaders(
              TwitterEndpoint.GET_FOLLOWERS,
              rateLimitInfo,
            )
          }

          const resetHeader = response.headers.get("x-rate-limit-reset")
          const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
          const resetAt =
            resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
              ? resetEpochSeconds * 1000
              : undefined

          throw new TwitterRateLimitError(
            `Failed to fetch followers for user ${targetUserId}: ${response.status}`,
            resetAt,
          )
        }

        throw new Error(
          `Failed to fetch followers for user ${targetUserId}: ${response.status} - ${
            data.detail || data.error || JSON.stringify(data)
          }`,
        )
      }

      const rateLimitInfo = parseRateLimitHeaders(response.headers)
      if (rateLimitInfo) {
        await this.endpointRateLimiter.updateFromRateLimitHeaders(
          TwitterEndpoint.GET_FOLLOWERS,
          rateLimitInfo,
        )
      }

      await this.endpointRateLimiter.incrementQuota(TwitterEndpoint.GET_FOLLOWERS)

      const batch = Array.isArray(data?.data)
        ? data.data.map((user: any) => ({
            userId: String(user.id),
            username: String(user.username || ""),
            name: String(user.name || ""),
            bio: typeof user.description === "string" ? user.description : "",
            profileImageUrl:
              typeof user.profile_image_url === "string" ? user.profile_image_url : undefined,
            followerCount: Number(user.public_metrics?.followers_count ?? 0),
            followingCount: Number(user.public_metrics?.following_count ?? 0),
            tweetCount: Number(user.public_metrics?.tweet_count ?? 0),
            isVerified: Boolean(user.verified),
            accountCreatedAt: user.created_at ? new Date(user.created_at) : undefined,
          }))
        : []

      followers.push(...batch)

      nextToken = data?.meta?.next_token
      if (!nextToken) {
        break
      }
    }

    return followers
  }

  async searchUsersByTopic(
    query: string,
    maxResults: number = 50,
  ): Promise<
    Array<{
      profile: {
        userId: string
        username: string
        name: string
        bio: string
        profileImageUrl?: string
        followerCount: number
        followingCount: number
        tweetCount: number
        isVerified: boolean
        accountCreatedAt?: Date
      }
      tweetText?: string
    }>
  > {
    const sanitizedQuery = query.trim()
    if (!sanitizedQuery) {
      return []
    }

    const maxLimit = Math.max(10, Math.min(maxResults, 200))
    const results: Array<{
      profile: {
        userId: string
        username: string
        name: string
        bio: string
        profileImageUrl?: string
        followerCount: number
        followingCount: number
        tweetCount: number
        isVerified: boolean
        accountCreatedAt?: Date
      }
      tweetText?: string
    }> = []

    let nextToken: string | undefined

    while (results.length < maxLimit) {
      const remaining = maxLimit - results.length
      // Twitter API requires max_results to be between 10 and 100
      const maxPerRequest = Math.max(10, Math.min(remaining, 100))

      const params = new URLSearchParams({
        query: sanitizedQuery,
        max_results: maxPerRequest.toString(),
        expansions: "author_id",
        "tweet.fields": "author_id,lang,created_at",
        "user.fields": "description,public_metrics,verified,profile_image_url,created_at",
      })

      if (nextToken) {
        params.set("next_token", nextToken)
      }

      const url = `https://api.twitter.com/2/tweets/search/recent?${params.toString()}`

      const { response, data } = await this.makeAuthenticatedRequest(url, {
        method: "GET",
      })

      if (!response.ok) {
        if (response.status === 429) {
          const resetHeader = response.headers.get("x-rate-limit-reset")
          const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
          const resetAt =
            resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
              ? resetEpochSeconds * 1000
              : undefined

          throw new TwitterRateLimitError(
            `Topic search failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
            resetAt,
          )
        }

        // Log detailed error for debugging
        const errorDetail = data?.detail || data?.error || data?.title || JSON.stringify(data)
        const errorMessage = `Topic search failed: ${response.status} - ${errorDetail}`
        console.error(`[TwitterOAuth] Search query that failed: "${sanitizedQuery}"`)
        console.error(`[TwitterOAuth] Full error response:`, JSON.stringify(data, null, 2))

        throw new Error(errorMessage)
      }

      const authorContext = new Map<string, string>()
      if (Array.isArray(data?.data)) {
        for (const tweet of data.data) {
          if (typeof tweet?.author_id === "string" && !authorContext.has(tweet.author_id)) {
            const textSnippet =
              typeof tweet?.text === "string" ? tweet.text.trim().slice(0, 160) : undefined
            if (textSnippet) {
              authorContext.set(tweet.author_id, textSnippet)
            }
          }
        }
      }

      const users = Array.isArray(data?.includes?.users) ? data.includes.users : []
      for (const user of users) {
        if (!user || typeof user.id !== "string") {
          continue
        }

        const profile = {
          userId: user.id,
          username: String(user.username || ""),
          name: String(user.name || ""),
          bio: typeof user.description === "string" ? user.description : "",
          profileImageUrl:
            typeof user.profile_image_url === "string" ? user.profile_image_url : undefined,
          followerCount: Number(user.public_metrics?.followers_count ?? 0),
          followingCount: Number(user.public_metrics?.following_count ?? 0),
          tweetCount: Number(user.public_metrics?.tweet_count ?? 0),
          isVerified: Boolean(user.verified),
          accountCreatedAt: user.created_at ? new Date(user.created_at) : undefined,
        }

        const tweetText = authorContext.get(user.id)
        results.push({ profile, tweetText })
      }

      nextToken = typeof data?.meta?.next_token === "string" ? data.meta.next_token : undefined

      if (!nextToken) {
        break
      }
    }

    const uniqueMap = new Map<
      string,
      { profile: (typeof results)[number]["profile"]; tweetText?: string }
    >()

    for (const entry of results) {
      if (!uniqueMap.has(entry.profile.userId)) {
        uniqueMap.set(entry.profile.userId, entry)
      }
    }

    return Array.from(uniqueMap.values())
  }

  /**
   * Resolve usernames to user profiles (normalized)
   */
  async getUsersByUsernames(usernames: string[]): Promise<
    Array<{
      userId: string
      username: string
      name: string
      bio: string
      profileImageUrl?: string
      followerCount: number
      followingCount: number
      tweetCount: number
      isVerified: boolean
      accountCreatedAt?: Date
    }>
  > {
    const results: Array<{
      userId: string
      username: string
      name: string
      bio: string
      profileImageUrl?: string
      followerCount: number
      followingCount: number
      tweetCount: number
      isVerified: boolean
      accountCreatedAt?: Date
    }> = []

    const cleaned = Array.from(
      new Set(
        usernames
          .map((u) =>
            String(u || "")
              .trim()
              .replace(/^@/, ""),
          )
          .filter((u) => u.length > 0),
      ),
    )
    if (cleaned.length === 0) return results

    for (let i = 0; i < cleaned.length; i += 100) {
      const batch = cleaned.slice(i, i + 100)
      const params = new URLSearchParams({
        usernames: batch.join(","),
        "user.fields": "description,public_metrics,verified,profile_image_url,created_at",
      })
      const url = `https://api.twitter.com/2/users/by?${params.toString()}`

      const { response, data } = await this.makeAuthenticatedRequest(url, {
        method: "GET",
      })

      if (!response.ok) {
        throw new Error(
          `Failed to resolve usernames: ${response.status} - ${data?.detail || data?.error || JSON.stringify(data)}`,
        )
      }

      const batchResults = Array.isArray(data?.data)
        ? data.data.map((user: any) => ({
            userId: String(user.id),
            username: String(user.username || ""),
            name: String(user.name || ""),
            bio: typeof user.description === "string" ? user.description : "",
            profileImageUrl:
              typeof user.profile_image_url === "string" ? user.profile_image_url : undefined,
            followerCount: Number(user.public_metrics?.followers_count ?? 0),
            followingCount: Number(user.public_metrics?.following_count ?? 0),
            tweetCount: Number(user.public_metrics?.tweet_count ?? 0),
            isVerified: Boolean(user.verified),
            accountCreatedAt: user.created_at ? new Date(user.created_at) : undefined,
          }))
        : []

      results.push(...batchResults)
    }

    const unique = new Map<string, (typeof results)[number]>()
    for (const r of results) {
      if (!unique.has(r.userId)) {
        unique.set(r.userId, r)
      }
    }
    return Array.from(unique.values())
  }

  /**
   * Resolve user IDs to user profiles (normalized)
   */
  async getUsersByIds(userIds: string[]): Promise<
    Array<{
      userId: string
      username: string
      name: string
      bio: string
      profileImageUrl?: string
      followerCount: number
      followingCount: number
      tweetCount: number
      isVerified: boolean
      accountCreatedAt?: Date
    }>
  > {
    const results: Array<{
      userId: string
      username: string
      name: string
      bio: string
      profileImageUrl?: string
      followerCount: number
      followingCount: number
      tweetCount: number
      isVerified: boolean
      accountCreatedAt?: Date
    }> = []

    const cleaned = Array.from(
      new Set(
        userIds.map((id) => String(id || "").trim()).filter((id) => /^\d+$/.test(id)), // Only numeric IDs
      ),
    )
    if (cleaned.length === 0) return results

    // Twitter API allows up to 100 user IDs per request
    for (let i = 0; i < cleaned.length; i += 100) {
      const batch = cleaned.slice(i, i + 100)
      const params = new URLSearchParams({
        ids: batch.join(","),
        "user.fields": "description,public_metrics,verified,profile_image_url,created_at",
      })
      const url = `https://api.twitter.com/2/users?${params.toString()}`

      const { response, data } = await this.makeAuthenticatedRequest(url, {
        method: "GET",
      })

      if (!response.ok) {
        // For critical errors (401, 403), throw to trigger token refresh
        // For other errors, log and continue with other batches (partial results)
        if (response.status === 401 || response.status === 403) {
          throw new Error(
            `Failed to fetch users by IDs (batch ${i / 100 + 1}): ${response.status} - ${data?.detail || data?.error || JSON.stringify(data)}`,
          )
        }
        // Log error but continue with other batches for non-auth errors
        console.warn(
          `[TwitterOAuth] Failed to fetch users by IDs (batch ${i / 100 + 1}): ${response.status} - ${data?.detail || data?.error || JSON.stringify(data)}`,
        )
        continue
      }

      const batchResults = Array.isArray(data?.data)
        ? data.data.map((user: any) => ({
            userId: String(user.id),
            username: String(user.username || ""),
            name: String(user.name || ""),
            bio: typeof user.description === "string" ? user.description : "",
            profileImageUrl:
              typeof user.profile_image_url === "string" ? user.profile_image_url : undefined,
            followerCount: Number(user.public_metrics?.followers_count ?? 0),
            followingCount: Number(user.public_metrics?.following_count ?? 0),
            tweetCount: Number(user.public_metrics?.tweet_count ?? 0),
            isVerified: Boolean(user.verified),
            accountCreatedAt: user.created_at ? new Date(user.created_at) : undefined,
          }))
        : []

      results.push(...batchResults)
    }

    const unique = new Map<string, (typeof results)[number]>()
    for (const r of results) {
      if (!unique.has(r.userId)) {
        unique.set(r.userId, r)
      }
    }
    return Array.from(unique.values())
  }

  async uploadMedia(
    mediaData: Buffer,
    mediaType: string,
    mediaCategory?: "tweet_image" | "tweet_video" | "dm_image" | "dm_video" | "dm_gif",
    retryCount = 0,
  ): Promise<string> {
    const maxRetries = 1 // Total of 2 attempts

    try {
      await this.ensureValidToken()

      // Determine if we need chunked upload based on size and type
      const mediaSizeInMB = mediaData.length / (1024 * 1024)
      const isVideo = mediaType.startsWith("video/")
      // Only videos require chunked upload
      const requiresChunkedUpload = isVideo

      if (requiresChunkedUpload) {
        // Use amplify_video for videos in v2 API
        const chunkedCategory = "amplify_video"
        return await this.uploadMediaChunked(mediaData, mediaType, chunkedCategory as any)
      }

      // Simple upload for images under 5MB
      console.log("📸 Uploading media:", {
        mediaType,
        sizeInMB: mediaSizeInMB.toFixed(2),
        category: mediaCategory,
        attempt: retryCount + 1,
        tokenLength: this.accessToken?.length || 0,
        tokenPreview: this.accessToken ? `${this.accessToken.substring(0, 10)}...` : "no token",
        endpoint: "https://api.x.com/2/media/upload",
        isExpired: this.expiresAt <= new Date(),
        expiresAt: this.expiresAt.toISOString(),
      })

      const formData = new FormData()
      const mediaArray = Uint8Array.from(mediaData)
      formData.append("media", new Blob([mediaArray], { type: mediaType }))
      if (mediaCategory) {
        formData.append("media_category", mediaCategory)
      }

      // Use v2 media upload endpoint with OAuth 2.0 and automatic refresh-retry
      const uploadUrl = "https://api.x.com/2/media/upload"

      const { response, data } = await this.makeAuthenticatedRequest(uploadUrl, {
        method: "POST",
        headers: {
          "User-Agent": "Squib/1.0",
        },
        body: formData,
      })

      // Response is already parsed by makeAuthenticatedRequest
      console.log("📸 Raw media upload response:", {
        status: response.status,
        ok: response.ok,
        data: data,
        contentType: response.headers.get("content-type"),
      })

      console.log("📸 Media upload response:", {
        status: response.status,
        ok: response.ok,
        hasMediaId: !!data.data?.id,
        error: data.error || data.errors,
        fullResponse: data,
      })

      if (!response.ok) {
        // Log the full error response for debugging
        console.error("❌ Media upload error response:", {
          status: response.status,
          headers: Object.fromEntries(response.headers.entries()),
          data: data,
          errors: data.errors,
          error: data.error,
          detail: data.detail,
          title: data.title,
          type: data.type,
        })

        const errorDetail =
          data.errors?.[0]?.message ||
          data.error ||
          data.detail ||
          data.title ||
          JSON.stringify(data)
        throw new Error(`Media upload failed (${response.status}): ${errorDetail}`)
      }

      // v2 API returns id in data object
      const mediaId = data.data?.id
      if (!mediaId) {
        throw new Error("No media ID returned from upload")
      }
      return mediaId
    } catch (error) {
      console.error("❌ Media upload error:", {
        attempt: retryCount + 1,
        error: error instanceof Error ? error.message : error,
        errorStack: error instanceof Error ? error.stack : undefined,
        mediaType: mediaType,
        mediaCategory: mediaCategory,
        isSimpleUpload: true,
      })

      // Retry logic
      if (retryCount < maxRetries) {
        const delay = Math.pow(2, retryCount) * 1000 // Exponential backoff
        console.log(`⏳ Retrying media upload in ${delay}ms...`)
        await new Promise((resolve) => setTimeout(resolve, delay))
        return this.uploadMedia(mediaData, mediaType, mediaCategory, retryCount + 1)
      }

      // If all retries failed, throw with detailed error
      if (error instanceof Error) {
        throw new Error(`Media upload failed after ${retryCount + 1} attempts: ${error.message}`)
      }
      throw error
    }
  }

  /**
   * Chunked upload for large media files (videos, large GIFs)
   * Implements Twitter's 3-step chunked upload process for v2 API
   */
  private async uploadMediaChunked(
    mediaData: Buffer,
    mediaType: string,
    mediaCategory: "amplify_video" | "tweet_video" | "dm_video" | "dm_gif",
  ): Promise<string> {
    const chunkSize = 5 * 1024 * 1024 // 5MB chunks
    const totalBytes = mediaData.length
    const totalChunks = Math.ceil(totalBytes / chunkSize)

    console.log("📦 Starting chunked upload:", {
      mediaType,
      mediaCategory,
      totalSizeMB: (totalBytes / (1024 * 1024)).toFixed(2),
      totalChunks,
    })

    // Step 1: INIT - Initialize the upload using v2 API
    const initBody = {
      media_type: mediaType,
      media_category: mediaCategory,
      total_bytes: totalBytes,
    }

    const { response: initResponse, data: initData } = await this.makeAuthenticatedRequest(
      "https://api.x.com/2/media/upload/initialize",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(initBody),
      },
    )

    console.log("📦 INIT response:", {
      status: initResponse.status,
      ok: initResponse.ok,
      data: initData,
    })

    if (!initResponse.ok) {
      console.error("❌ INIT failed with response:", initData)
      throw new Error(
        `Chunked upload INIT failed: ${initData.errors?.[0]?.message || initData.error || initData.detail || JSON.stringify(initData)}`,
      )
    }

    // v2 API returns id in data object
    const mediaId = initData.data?.id
    if (!mediaId) {
      console.error("❌ No media ID in response:", initData)
      throw new Error("No media ID returned from INIT response")
    }
    console.log("📦 INIT complete, media_id:", mediaId)

    // Step 2: APPEND chunks - Upload media in chunks
    for (let segmentIndex = 0; segmentIndex < totalChunks; segmentIndex++) {
      const start = segmentIndex * chunkSize
      const end = Math.min(start + chunkSize, totalBytes)
      const chunk = mediaData.slice(start, end)

      console.log(`📦 Uploading chunk ${segmentIndex + 1}/${totalChunks}...`)

      // Use v2 endpoint for APPEND with multipart form data
      const appendFormData = new FormData()
      appendFormData.append(
        "media",
        new Blob([chunk], { type: "application/octet-stream" }),
        "chunk.mp4",
      )
      appendFormData.append("segment_index", segmentIndex.toString())

      const { response: appendResponse } = await this.makeAuthenticatedRequest(
        `https://api.x.com/2/media/upload/${mediaId}/append`,
        {
          method: "POST",
          body: appendFormData,
        },
      )

      if (!appendResponse.ok) {
        console.error("❌ Chunked upload APPEND failed:", {
          chunk: segmentIndex + 1,
          totalChunks: totalChunks,
          status: appendResponse.status,
          mediaId: mediaId,
        })
        throw new Error(`Chunked upload APPEND failed for chunk ${segmentIndex}`)
      }
    }

    // Step 3: FINALIZE - Complete the upload
    console.log("📦 Finalizing upload...")

    const { response: finalizeResponse, data: finalizeData } = await this.makeAuthenticatedRequest(
      `https://api.x.com/2/media/upload/${mediaId}/finalize`,
      {
        method: "POST",
        // No body required for finalize
      },
    )

    if (!finalizeResponse.ok) {
      console.error("❌ Chunked upload FINALIZE failed:", {
        status: finalizeResponse.status,
        error: finalizeData.errors?.[0]?.message || finalizeData.error,
        fullError: finalizeData,
        mediaId: mediaId,
      })
      throw new Error(
        `Chunked upload FINALIZE failed: ${finalizeData.errors?.[0]?.message || finalizeData.error || "Unknown error"}`,
      )
    }

    // Check processing status for async media (v2 format)
    const processingInfo = finalizeData.data?.processing_info
    if (processingInfo && processingInfo.state === "pending") {
      console.log("📦 Media is processing asynchronously...")
      await this.waitForMediaProcessing(mediaId, processingInfo.check_after_secs || 1)
    }

    console.log("✅ Chunked upload complete:", mediaId)
    return mediaId
  }

  /**
   * Wait for async media processing to complete
   */
  private async waitForMediaProcessing(
    mediaId: string,
    checkAfterSecs: number,
    maxAttempts = 30,
  ): Promise<void> {
    let attempts = 0

    while (attempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, checkAfterSecs * 1000))

      // v2 API status check endpoint
      const statusParams = new URLSearchParams({
        media_id: mediaId,
        command: "STATUS",
      })

      const statusUrl = `https://api.x.com/2/media/upload?${statusParams}`

      const { response: statusResponse, data: statusData } = await this.makeAuthenticatedRequest(
        statusUrl,
        {
          method: "GET",
        },
      )

      if (!statusResponse.ok) {
        console.error("❌ Media status check failed:", {
          status: statusResponse.status,
          error: statusData.errors?.[0]?.message || statusData.error,
          fullError: statusData,
          mediaId: mediaId,
          attempt: attempts + 1,
        })
        throw new Error(
          `Media status check failed: ${statusData.errors?.[0]?.message || statusData.error || "Unknown error"}`,
        )
      }

      const processingInfo = statusData.data?.processing_info
      const state = processingInfo?.state || statusData.data?.state
      console.log(`📦 Processing status: ${state} (attempt ${attempts + 1}/${maxAttempts})`)

      if (state === "succeeded" || state === "success") {
        return
      } else if (state === "failed" || state === "fail") {
        const errorMessage =
          processingInfo?.error?.message || processingInfo?.error?.name || "Unknown error"
        console.error("❌ Media processing failed:", {
          state: state,
          errorMessage: errorMessage,
          fullProcessingInfo: processingInfo,
          mediaId: mediaId,
        })
        throw new Error(`Media processing failed: ${errorMessage}`)
      }

      // Update check interval if provided
      checkAfterSecs = processingInfo?.check_after_secs || checkAfterSecs || 1
      attempts++
    }

    throw new Error("Media processing timed out")
  }

  async uploadMediaFromUrl(
    imageUrl: string,
    mediaCategory?: "tweet_image" | "tweet_video",
  ): Promise<string> {
    await this.ensureValidToken()

    console.log("🌐 Downloading media from URL:", {
      url: imageUrl.substring(0, 100) + "...",
      isSignedUrl: imageUrl.includes("sign=") || imageUrl.includes("token="),
    })

    try {
      // Download the image with timeout
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 30000) // 30 second timeout

      const imageResponse = await fetch(imageUrl, {
        signal: controller.signal,
        headers: {
          // Some signed URLs require specific headers
          Accept: "image/*,video/*",
        },
      })

      clearTimeout(timeout)

      if (!imageResponse.ok) {
        console.error("❌ Failed to download media:", {
          status: imageResponse.status,
          statusText: imageResponse.statusText,
          url: imageUrl.substring(0, 100) + "...",
          headers: Object.fromEntries(imageResponse.headers.entries()),
        })
        throw new Error(
          `Failed to download media from URL: HTTP ${imageResponse.status} ${imageResponse.statusText}`,
        )
      }

      const imageBuffer = Buffer.from(await imageResponse.arrayBuffer())

      // Validate download size
      const sizeInMB = imageBuffer.length / (1024 * 1024)
      console.log("🌐 Downloaded media:", {
        sizeInMB: sizeInMB.toFixed(2),
        contentType: imageResponse.headers.get("content-type"),
      })

      // Validate file size based on Twitter limits
      if (sizeInMB > 512) {
        throw new Error(`Media file too large: ${sizeInMB.toFixed(2)}MB (max 512MB)`)
      }

      // Determine media type from the response or URL
      let mediaType = imageResponse.headers.get("content-type") || "image/jpeg"

      // Clean up media type (remove charset etc)
      mediaType = mediaType.split(";")[0].trim()

      // Validate media type
      const supportedTypes = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/gif",
        "image/webp",
        "video/mp4",
        "video/quicktime",
        "video/mpeg",
      ]

      if (!supportedTypes.includes(mediaType)) {
        // Fallback based on URL extension
        const urlPath = new URL(imageUrl).pathname.toLowerCase()
        if (urlPath.endsWith(".png")) {
          mediaType = "image/png"
        } else if (urlPath.endsWith(".gif")) {
          mediaType = "image/gif"
        } else if (urlPath.endsWith(".webp")) {
          mediaType = "image/webp"
        } else if (urlPath.endsWith(".mp4")) {
          mediaType = "video/mp4"
        } else if (urlPath.endsWith(".jpg") || urlPath.endsWith(".jpeg")) {
          mediaType = "image/jpeg"
        } else {
          console.warn("⚠️ Unknown media type, defaulting to image/jpeg")
          mediaType = "image/jpeg"
        }
      }

      // Auto-detect category if not provided
      if (!mediaCategory) {
        if (mediaType.startsWith("video/")) {
          // Videos need special handling - we'll let uploadMedia decide
          mediaCategory = "tweet_video"
        } else {
          // All images (including GIFs) use tweet_image category
          mediaCategory = "tweet_image"
        }
      }

      return await this.uploadMedia(imageBuffer, mediaType, mediaCategory)
    } catch (error) {
      console.error("❌ uploadMediaFromUrl failed:", {
        error: error instanceof Error ? error.message : error,
        errorName: error instanceof Error ? error.name : undefined,
        url: imageUrl.substring(0, 100) + "...",
        mediaCategory: mediaCategory,
      })
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Media download timed out after 30 seconds")
      }
      throw error
    }
  }

  async uploadMediaFromImageIds(imageIds: string[]): Promise<string[]> {
    if (!imageIds || imageIds.length === 0) {
      return []
    }

    // Note: This method would need database access which requires importing @squib/db
    // For now, we'll return empty array and handle this in the TwitterClient layer
    // TODO: Consider if OAuth client should have database access or if this should be handled elsewhere
    return []
  }

  async getUserByUsername(
    username: string,
  ): Promise<{ id: string; username: string; name?: string }> {
    await this.ensureValidToken()

    const url = `https://api.twitter.com/2/users/by/username/${username}?user.fields=name,profile_image_url`

    const { response, data } = await this.makeAuthenticatedRequest(url, {
      method: "GET",
    })

    if (!response.ok) {
      if (response.status === 429) {
        const resetHeader = response.headers.get("x-rate-limit-reset")
        const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
        const resetAt =
          resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
            ? resetEpochSeconds * 1000
            : undefined
        throw new TwitterRateLimitError(`Get user by username failed: ${response.status}`, resetAt)
      }
      throw new Error(
        `Get user by username failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
      )
    }

    if (!data.data) {
      throw new Error(`User not found: ${username}`)
    }

    return {
      id: data.data.id,
      username: data.data.username,
      name: data.data.name,
    }
  }

  async getRecentTweetsForUser(userId: string, count: number = 5): Promise<any[]> {
    await this.ensureValidToken()

    const quotaCheck = await this.endpointRateLimiter.checkQuota(TwitterEndpoint.GET_USER_TWEETS)

    if (!quotaCheck.allowed) {
      throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
    }

    const maxResults = Math.min(Math.max(1, count), 100)
    const params = new URLSearchParams({
      max_results: maxResults.toString(),
      "tweet.fields": "created_at,author_id,public_metrics,conversation_id,lang,text",
      exclude: "replies,retweets",
    })

    const url = `https://api.twitter.com/2/users/${userId}/tweets?${params.toString()}`

    const { response, data } = await this.makeAuthenticatedRequest(url, {
      method: "GET",
    })

    if (!response.ok) {
      if (response.status === 429) {
        const rateLimitInfo = parseRateLimitHeaders(response.headers)
        if (rateLimitInfo) {
          await this.endpointRateLimiter.updateFromRateLimitHeaders(
            TwitterEndpoint.GET_USER_TWEETS,
            rateLimitInfo,
          )
        }

        const resetHeader = response.headers.get("x-rate-limit-reset")
        const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
        const resetAt =
          resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
            ? resetEpochSeconds * 1000
            : undefined
        throw new TwitterRateLimitError(`Get recent tweets failed: ${response.status}`, resetAt)
      }
      throw new Error(
        `Get recent tweets failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
      )
    }

    const rateLimitInfo = parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      await this.endpointRateLimiter.updateFromRateLimitHeaders(
        TwitterEndpoint.GET_USER_TWEETS,
        rateLimitInfo,
      )
    }

    await this.endpointRateLimiter.incrementQuota(TwitterEndpoint.GET_USER_TWEETS)

    return Array.isArray(data.data) ? data.data : []
  }

  async sendDirectMessage(
    recipientUserId: string,
    message: string,
  ): Promise<{ messageId: string; conversationId: string }> {
    await this.ensureValidToken()

    const quotaCheck = await this.endpointRateLimiter.checkQuota(TwitterEndpoint.SEND_DM)

    console.log("📬 DM quota check result:", {
      endpoint: TwitterEndpoint.SEND_DM,
      allowed: quotaCheck.allowed,
      reason: quotaCheck.reason,
      resetAt: quotaCheck.resetAt,
      currentUsage: this.endpointRateLimiter.getEndpointUsage(TwitterEndpoint.SEND_DM),
    })

    if (!quotaCheck.allowed) {
      throw new TwitterRateLimitError(
        quotaCheck.reason || "Twitter API rate limit exceeded",
        undefined,
      )
    }

    const url = `https://api.twitter.com/2/dm_conversations/with/${recipientUserId}/messages`

    const requestBody = {
      text: message,
    }

    const { response, data } = await this.makeAuthenticatedRequest(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    console.log("DM send response:", {
      status: response.status,
      ok: response.ok,
      data: data,
      headers: {
        "x-rate-limit-limit": response.headers.get("x-rate-limit-limit"),
        "x-rate-limit-remaining": response.headers.get("x-rate-limit-remaining"),
        "x-rate-limit-reset": response.headers.get("x-rate-limit-reset"),
        "x-user-limit-24hour-limit": response.headers.get("x-user-limit-24hour-limit"),
        "x-user-limit-24hour-remaining": response.headers.get("x-user-limit-24hour-remaining"),
        "x-user-limit-24hour-reset": response.headers.get("x-user-limit-24hour-reset"),
      },
    })

    if (!response.ok) {
      if (response.status === 429) {
        const rateLimitInfo = parseRateLimitHeaders(response.headers)
        if (rateLimitInfo) {
          await this.endpointRateLimiter.updateFromRateLimitHeaders(
            TwitterEndpoint.SEND_DM,
            rateLimitInfo,
          )
        }

        const resetHeader = response.headers.get("x-rate-limit-reset")
        const resetEpochSeconds = resetHeader ? Number(resetHeader) : undefined
        const resetAt =
          resetEpochSeconds && !Number.isNaN(resetEpochSeconds)
            ? resetEpochSeconds * 1000
            : undefined
        throw new TwitterRateLimitError(
          `Send DM failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
          resetAt,
        )
      }

      const errorMessage = data.detail || data.error || JSON.stringify(data)
      throw new Error(`Send DM failed: ${response.status} - ${errorMessage}`)
    }

    if (!data.data || !data.data.dm_conversation_id || !data.data.dm_event_id) {
      throw new Error("Invalid DM response format")
    }

    const rateLimitInfo = parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      await this.endpointRateLimiter.updateFromRateLimitHeaders(
        TwitterEndpoint.SEND_DM,
        rateLimitInfo,
      )
    }

    await this.endpointRateLimiter.incrementQuota(TwitterEndpoint.SEND_DM)

    return {
      messageId: data.data.dm_event_id,
      conversationId: data.data.dm_conversation_id,
    }
  }

  getCurrentUserId(): string {
    return this.userId
  }

  getCurrentAccessToken(): string {
    return this.accessToken
  }

  getEndpointRateLimiter(): EndpointRateLimitManager {
    return this.endpointRateLimiter
  }
}
