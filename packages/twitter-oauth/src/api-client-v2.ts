import {
  TwitterCredentialsOAuth,
  CreateTweetResponse,
  TimelineResponse,
  LikeResponse,
  createTweetResponseSchema,
  timelineResponseSchema,
  likeResponseSchema,
  mediaUploadResponseSchema,
} from "./types.js"
import { refreshAccessToken } from "./oauth-flow.js"
import { TwitterQuotaManager } from "./quota-manager.js"

// Security utility to redact sensitive tokens in logs
function redactToken(token: string | undefined): string {
  if (!token) return "undefined"
  if (token.length <= 8) return "[REDACTED]"
  return `${token.substring(0, 4)}...[REDACTED]...${token.substring(token.length - 4)}`
}

export class TwitterOAuthClient {
  private accessToken: string
  private refreshToken?: string
  private expiresAt: Date
  private clientId: string
  private clientSecret: string
  private userId: string
  private quotaManager: TwitterQuotaManager
  private onTokenRefresh?: (tokens: {
    accessToken: string
    refreshToken?: string
    expiresAt: Date
  }) => Promise<void>
  private onAuthFailure?: (error: Error) => Promise<void>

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
    // Ensure expiresAt is a Date object, not a string
    this.expiresAt =
      credentials.oauthData.expiresAt instanceof Date
        ? credentials.oauthData.expiresAt
        : new Date(credentials.oauthData.expiresAt)
    this.clientId = credentials.oauthData.clientId
    this.clientSecret = clientSecret
    this.userId = credentials.oauthData.userId
    this.quotaManager = new TwitterQuotaManager(credentialsId)
    this.onTokenRefresh = onTokenRefresh
    this.onAuthFailure = onAuthFailure

    // Load quota usage from database
    this.quotaManager.loadUsageFromDatabase().catch((error) => {
      console.error("Failed to load quota usage from database:", error)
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

  private async refreshAccessTokenInternal(): Promise<void> {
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

      // Comprehensive OAuth error patterns that require re-authentication
      const oauthFailurePatterns = [
        "invalid",
        "expired",
        "unauthorized",
        "revoked",
        "authentication failed",
        "token not found",
        "access denied",
        "forbidden",
        "invalid_token",
        "token_expired",
        "authorization_pending",
        "invalid_client",
        "invalid_grant",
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

  async createTweet(
    text: string,
    mediaIds?: string[],
    replyToTweetId?: string,
    quoteTweetId?: string,
  ): Promise<CreateTweetResponse> {
    await this.ensureValidToken()

    // Check quota before making the request
    const quotaCheck = await this.quotaManager.checkQuota("write")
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

    const response = await fetch("https://api.twitter.com/2/tweets", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(tweetData),
    })

    const data = await response.json()

    console.log("🐦 Tweet creation response:", {
      status: response.status,
      ok: response.ok,
      data: data,
    })

    // Parse and sync with Twitter's rate limit headers
    const rateLimitInfo = this.quotaManager.parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      this.quotaManager.updateFromRateLimitHeaders(rateLimitInfo)
    }

    if (!response.ok) {
      throw new Error(
        `Create tweet failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
      )
    }

    // Increment quota after successful request
    await this.quotaManager.incrementQuota("write")

    // Validate response schema and return typed data
    return createTweetResponseSchema.parse(data)
  }

  async likeTweet(tweetId: string, retryCount = 0): Promise<LikeResponse> {
    const maxRetries = 2

    try {
      await this.ensureValidToken()

      // Check quota before making the request
      const quotaCheck = await this.quotaManager.checkQuota("write")
      if (!quotaCheck.allowed) {
        throw new Error(`Quota exceeded: ${quotaCheck.reason}`)
      }

      console.log("🤍 Attempting to like tweet:", { tweetId, retryCount, maxRetries })

      const response = await fetch(`https://api.twitter.com/2/users/${this.userId}/likes`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tweet_id: tweetId,
        }),
      })

      const data = await response.json()

      console.log("🤍 Like tweet response:", {
        status: response.status,
        ok: response.ok,
        data: data,
        retryCount,
      })

      if (!response.ok) {
        const errorMessage = data.detail || data.error || `HTTP ${response.status}`
        const error = new Error(`Like tweet failed: ${errorMessage}`)

        // Check if this is an OAuth error that should trigger re-authentication
        const lowerErrorMessage = errorMessage.toLowerCase()
        const oauthFailurePatterns = [
          "invalid",
          "expired",
          "unauthorized",
          "revoked",
          "authentication failed",
          "token not found",
          "access denied",
          "forbidden",
          "invalid_token",
          "token_expired",
        ]

        const isOAuthError = oauthFailurePatterns.some((pattern) =>
          lowerErrorMessage.includes(pattern),
        )

        if (isOAuthError) {
          console.error("🚨 OAuth error detected in likeTweet:", { errorMessage, isOAuthError })
          if (this.onAuthFailure) {
            console.log("🔄 Triggering onAuthFailure from likeTweet...")
            try {
              await this.onAuthFailure(error)
              console.log("✅ onAuthFailure completed from likeTweet")
            } catch (callbackError) {
              console.error("❌ onAuthFailure failed in likeTweet:", callbackError)
            }
          }
          throw error // Don't retry OAuth errors
        }

        // Retry transient errors
        if (retryCount < maxRetries && (response.status === 429 || response.status >= 500)) {
          const delay = Math.pow(2, retryCount) * 1000 // Exponential backoff
          console.log(
            `⏳ Retrying like tweet in ${delay}ms (attempt ${retryCount + 1}/${maxRetries})`,
          )
          await new Promise((resolve) => setTimeout(resolve, delay))
          return this.likeTweet(tweetId, retryCount + 1)
        }

        throw error
      }

      // Increment quota after successful request
      await this.quotaManager.incrementQuota("write")

      console.log("✅ Successfully liked tweet:", { tweetId, retryCount })
      return likeResponseSchema.parse(data)
    } catch (error) {
      console.error("❌ Error in likeTweet:", {
        tweetId,
        retryCount,
        error: error instanceof Error ? error.message : error,
      })
      throw error
    }
  }

  async unlikeTweet(tweetId: string): Promise<LikeResponse> {
    await this.ensureValidToken()

    const response = await fetch(
      `https://api.twitter.com/2/users/${this.userId}/likes/${tweetId}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
        },
      },
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(`Unlike tweet failed: ${data.detail || data.error || "Unknown error"}`)
    }

    return likeResponseSchema.parse(data)
  }

  async retweet(tweetId: string): Promise<any> {
    await this.ensureValidToken()

    const response = await fetch(`https://api.twitter.com/2/users/${this.userId}/retweets`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tweet_id: tweetId,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(`Retweet failed: ${data.detail || data.error || "Unknown error"}`)
    }

    return data
  }

  async unretweet(tweetId: string): Promise<any> {
    await this.ensureValidToken()

    const response = await fetch(
      `https://api.twitter.com/2/users/${this.userId}/retweets/${tweetId}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
        },
      },
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(`Unretweet failed: ${data.detail || data.error || "Unknown error"}`)
    }

    return data
  }

  async getHomeTimeline(
    maxResults: number = 10,
    paginationToken?: string,
  ): Promise<TimelineResponse> {
    await this.ensureValidToken()

    const params = new URLSearchParams({
      max_results: maxResults.toString(),
      "tweet.fields": "created_at,author_id,public_metrics,conversation_id",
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

    const response = await fetch(timelineUrl, {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
      },
    })

    const data = await response.json()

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

    // Parse and sync with Twitter's rate limit headers for read operations
    const rateLimitInfo = this.quotaManager.parseRateLimitHeaders(response.headers)
    if (rateLimitInfo) {
      this.quotaManager.updateFromRateLimitHeaders(rateLimitInfo)
    }

    if (!response.ok) {
      console.error("📱 Timeline fetch failed:", data)
      throw new Error(
        `Get home timeline failed: ${response.status} - ${data.detail || data.error || JSON.stringify(data)}`,
      )
    }

    return timelineResponseSchema.parse({
      ...data,
      rateLimit: rateLimitInfo ? {
        remaining: rateLimitInfo.remaining,
        limit: rateLimitInfo.limit,
        reset: rateLimitInfo.reset.getTime()
      } : undefined
    })
  }

  async uploadMedia(
    mediaData: Buffer,
    mediaType: string,
    mediaCategory?:
      | "tweet_image"
      | "tweet_video"
      | "dm_image"
      | "dm_video"
      | "dm_gif",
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
      formData.append("media", new Blob([mediaData], { type: mediaType }))
      if (mediaCategory) {
        formData.append("media_category", mediaCategory)
      }

      // Use v2 media upload endpoint with OAuth 2.0
      const uploadUrl = "https://api.x.com/2/media/upload"
      const headers: HeadersInit = {
        Authorization: `Bearer ${this.accessToken}`,
        "User-Agent": "Squib/1.0",
      }

      const response = await fetch(uploadUrl, {
        method: "POST",
        headers,
        body: formData,
      })

      // Check if response has content before parsing
      const responseText = await response.text()
      console.log("📸 Raw media upload response:", {
        status: response.status,
        ok: response.ok,
        contentLength: responseText.length,
        preview: responseText.substring(0, 200),
        contentType: response.headers.get("content-type"),
      })

      // Handle empty responses
      if (!responseText || responseText.trim() === "") {
        if (response.status === 401) {
          throw new Error(
            "Twitter API authentication failed - OAuth token may be invalid or expired",
          )
        }
        throw new Error(`Empty response from Twitter API (HTTP ${response.status})`)
      }

      let data: any
      try {
        data = JSON.parse(responseText)
      } catch (parseError) {
        console.error("❌ Failed to parse Twitter response:", responseText)
        // Check if it's HTML (common error response)
        if (responseText.includes("<!DOCTYPE") || responseText.includes("<html")) {
          throw new Error(
            `Twitter API returned HTML instead of JSON (HTTP ${response.status}) - likely an authentication or endpoint error`,
          )
        }
        throw new Error(`Invalid JSON response from Twitter: ${responseText.substring(0, 100)}`)
      }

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
        
        const errorDetail = data.errors?.[0]?.message || data.error || data.detail || data.title || JSON.stringify(data)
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
        isSimpleUpload: true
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

    const initResponse = await fetch("https://api.x.com/2/media/upload/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(initBody),
    })

    const initData = await initResponse.json()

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

      const appendResponse = await fetch(`https://api.x.com/2/media/upload/${mediaId}/append`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
        },
        body: appendFormData,
      })

      if (!appendResponse.ok) {
        const appendError = await appendResponse.text()
        console.error("❌ Chunked upload APPEND failed:", {
          chunk: segmentIndex + 1,
          totalChunks: totalChunks,
          status: appendResponse.status,
          error: appendError,
          mediaId: mediaId
        })
        throw new Error(`Chunked upload APPEND failed for chunk ${segmentIndex}: ${appendError}`)
      }
    }

    // Step 3: FINALIZE - Complete the upload
    console.log("📦 Finalizing upload...")

    const finalizeResponse = await fetch(`https://api.x.com/2/media/upload/${mediaId}/finalize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
      },
      // No body required for finalize
    })

    const finalizeData = await finalizeResponse.json()

    if (!finalizeResponse.ok) {
      console.error("❌ Chunked upload FINALIZE failed:", {
        status: finalizeResponse.status,
        error: finalizeData.errors?.[0]?.message || finalizeData.error,
        fullError: finalizeData,
        mediaId: mediaId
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

      const statusResponse = await fetch(statusUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
        },
      })

      const statusData = await statusResponse.json()

      if (!statusResponse.ok) {
        console.error("❌ Media status check failed:", {
          status: statusResponse.status,
          error: statusData.errors?.[0]?.message || statusData.error,
          fullError: statusData,
          mediaId: mediaId,
          attempt: attempts + 1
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
          mediaId: mediaId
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
          headers: Object.fromEntries(imageResponse.headers.entries())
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
        mediaCategory: mediaCategory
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

  getCurrentUserId(): string {
    return this.userId
  }

  getCurrentAccessToken(): string {
    return this.accessToken
  }

  getQuotaManager(): TwitterQuotaManager {
    return this.quotaManager
  }

  async getQuotaStats() {
    return this.quotaManager.getUsageStats()
  }

  async getRemainingQuota() {
    return this.quotaManager.getRemainingQuota()
  }
}
