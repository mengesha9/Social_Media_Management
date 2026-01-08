import { RedditCredentialsOAuth } from "@squib/db"
import logger from "@squib/logger"
import { refreshAccessToken } from "./oauth-flow"
import { RedditMediaAsset, RedditTokens, SubmitMediaParams } from "./types"

// Feature flag for media posts (images/videos). Default true; tests may toggle.
export const REDDIT_MEDIA_POSTS_ENABLED = process.env.REDDIT_MEDIA_POSTS_ENABLED
  ? process.env.REDDIT_MEDIA_POSTS_ENABLED === "true"
  : true

export class RedditOAuthClient {
  private credentials: RedditCredentialsOAuth
  private clientSecret: string
  private credentialsId: string
  private onTokenRefresh?: (tokens: RedditTokens) => Promise<void>
  private onAuthFailure?: (error: Error) => Promise<void>
  private userAgent: string

  constructor(
    credentials: RedditCredentialsOAuth,
    clientSecret: string,
    credentialsId: string,
    onTokenRefresh?: (tokens: RedditTokens) => Promise<void>,
    onAuthFailure?: (error: Error) => Promise<void>,
  ) {
    this.credentials = credentials
    this.clientSecret = clientSecret
    this.credentialsId = credentialsId
    this.onTokenRefresh = onTokenRefresh
    this.onAuthFailure = onAuthFailure
    this.userAgent = process.env.REDDIT_USER_AGENT || "Squib/1.0"
  }

  private async getValidAccessToken(): Promise<string> {
    // Check if token is expired or about to expire (within 5 minutes)
    const now = new Date()
    const expiryBuffer = new Date(now.getTime() + 5 * 60 * 1000) // 5 minutes buffer

    if (this.credentials.oauthData.expiresAt > expiryBuffer) {
      return this.credentials.oauthData.accessToken
    }

    // Token is expired or about to expire, refresh it
    try {
      logger.info("Refreshing Reddit access token", {
        credentialsId: this.credentialsId,
        username: this.credentials.username,
      })

      const clientId = process.env.REDDIT_CLIENT_ID
      if (!clientId) {
        const error = new Error("REDDIT_CLIENT_ID is not set")
        logger.error("Reddit OAuth refresh misconfiguration", {
          area: "reddit",
          event: "oauth_refresh_missing_client_id",
          credentialsId: this.credentialsId,
        })
        if (this.onAuthFailure) {
          await this.onAuthFailure(error)
        }
        throw error
      }

      const tokens = await refreshAccessToken(
        clientId,
        this.clientSecret,
        this.credentials.oauthData.refreshToken,
      )

      // Update credentials
      this.credentials.oauthData = {
        ...this.credentials.oauthData,
        accessToken: tokens.accessToken,
        expiresAt: tokens.expiresAt,
      }

      // Call the callback to persist the new tokens
      if (this.onTokenRefresh) {
        await this.onTokenRefresh(tokens)
      }

      return tokens.accessToken
    } catch (error) {
      logger.error("Failed to refresh Reddit access token", {
        area: "reddit",
        event: "oauth_refresh_failed",
        credentialsId: this.credentialsId,
        reason: error instanceof Error ? error.message : String(error),
      })

      if (this.onAuthFailure) {
        await this.onAuthFailure(error as Error)
      }

      throw error
    }
  }

  async makeRequest<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
    try {
      const accessToken = await this.getValidAccessToken()

      const response = await fetch(`https://oauth.reddit.com${endpoint}`, {
        ...options,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "User-Agent": this.userAgent,
          ...options.headers,
        },
      })

      if (!response.ok) {
        const errorText = await response.text()

        // Detect HTML responses (Reddit returns HTML pages for 404s, rate limits, etc.)
        const isHtmlResponse =
          errorText.trim().startsWith("<!doctype") || errorText.trim().startsWith("<html")
        const cleanErrorText = isHtmlResponse
          ? `HTML error page (likely subreddit not found or access denied)`
          : errorText.length > 500
            ? errorText.substring(0, 500) + "..."
            : errorText

        logger.error("Reddit API request failed", {
          endpoint,
          status: response.status,
          error: cleanErrorText,
          isHtmlResponse,
        })

        // Authentication handling
        if (response.status === 401) {
          const error = new Error("Reddit authentication failed")
          if (this.onAuthFailure) {
            await this.onAuthFailure(error)
          }
          throw error
        }

        // 403 can be due to insufficient scope or endpoint restrictions; do not hard-stop the engine
        if (response.status === 403) {
          // If the payload suggests token/scope problems, surface a clearer message without onAuthFailure
          if (/insufficient_scope|invalid_token/i.test(errorText)) {
            throw new Error(`Reddit API forbidden: ${cleanErrorText}`)
          }
          // Otherwise treat as permission/feature restriction; let callers handle gracefully
          throw new Error(`Reddit API forbidden: ${cleanErrorText}`)
        }

        // 404 with HTML page means resource doesn't exist
        if (response.status === 404 && isHtmlResponse) {
          throw new Error(`Reddit resource not found: ${endpoint}`)
        }

        throw new Error(`Reddit API error: ${response.status} - ${cleanErrorText}`)
      }

      const data = await response.json()
      return data
    } catch (error) {
      // Only log if it's not already logged (new errors we're throwing)
      const errorMessage = error instanceof Error ? error.message : String(error)
      const isAlreadyLogged = errorMessage.startsWith("Reddit ")
      if (!isAlreadyLogged) {
        logger.error("Reddit API request error", {
          endpoint,
          error: errorMessage,
        })
      }
      throw error
    }
  }

  async post(endpoint: string, body: any): Promise<any> {
    return this.makeRequest(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(body).toString(),
    })
  }

  async get(endpoint: string, params?: Record<string, string>): Promise<any> {
    const queryString = params ? `?${new URLSearchParams(params).toString()}` : ""
    return this.makeRequest(`${endpoint}${queryString}`, {
      method: "GET",
    })
  }

  async getUserInfo() {
    return this.get("/api/v1/me")
  }

  async getSubreddit(subreddit: string) {
    return this.get(`/r/${subreddit}/about`)
  }

  async getSubredditRules(subreddit: string) {
    return this.get(`/r/${subreddit}/about/rules`)
  }

  async getPostRequirements(subreddit: string) {
    // Returns structured post requirements (flair required, body rules, etc.) if available
    return this.get(`/r/${subreddit}/about/postrequirements`)
  }

  /**
   * Fetches available post flairs for a subreddit using cascading fallback strategy
   * Returns { flairs: array, source: string } or throws with helpful error
   */
  async getFlairOptions(subreddit: string): Promise<{ flairs: any[]; source: string }> {
    // Strategy 1: Try v2 endpoint (most complete, modern)
    try {
      const result = await this.get(`/r/${subreddit}/api/link_flair_v2`)
      if (Array.isArray(result) && result.length > 0) {
        return { flairs: result, source: "link_flair_v2" }
      }
    } catch (error) {
      // Log but continue to fallbacks
      console.log(
        `[Reddit] link_flair_v2 failed for r/${subreddit}:`,
        error instanceof Error ? error.message : String(error),
      )
    }

    // Strategy 2: Try v1 endpoint (older, might have different permissions)
    try {
      const result = await this.get(`/r/${subreddit}/api/link_flair`)
      if (Array.isArray(result) && result.length > 0) {
        return { flairs: result, source: "link_flair_v1" }
      }
    } catch (error) {
      console.log(
        `[Reddit] link_flair_v1 failed for r/${subreddit}:`,
        error instanceof Error ? error.message : String(error),
      )
    }

    // Strategy 3: Check subreddit about to at least determine if flair is required
    try {
      const about = await this.getSubreddit(subreddit)
      const linkFlairEnabled = about?.data?.link_flair_enabled || about?.link_flair_enabled

      if (linkFlairEnabled) {
        // Flair is enabled but we can't fetch the list
        throw new Error("FLAIR_FETCH_FORBIDDEN")
      } else {
        // Flair not enabled, return empty array
        return { flairs: [], source: "subreddit_about" }
      }
    } catch (error) {
      if (error instanceof Error && error.message === "FLAIR_FETCH_FORBIDDEN") {
        throw error
      }
      console.log(
        `[Reddit] subreddit about failed for r/${subreddit}:`,
        error instanceof Error ? error.message : String(error),
      )
    }

    // All strategies failed - throw with helpful message
    throw new Error("FLAIR_FETCH_FAILED")
  }

  async getSubredditPosts(subreddit: string, sort: string = "hot", limit: number = 25) {
    return this.get(`/r/${subreddit}/${sort}`, {
      limit: limit.toString(),
      raw_json: "1", // Prevents Reddit from HTML-encoding special characters
    })
  }

  async submitPost(
    subreddit: string,
    title: string,
    text?: string,
    url?: string,
    flair?: { flairId?: string; flairText?: string },
  ) {
    const params: any = {
      sr: subreddit,
      title: title,
      api_type: "json",
    }

    if (text) {
      params.kind = "self"
      params.text = text
    } else if (url) {
      params.kind = "link"
      params.url = url
    }

    if (flair?.flairId) {
      params.flair_id = flair.flairId
    }
    if (flair?.flairText) {
      params.flair_text = flair.flairText
    }

    return this.post("/api/submit", params)
  }

  async submitComment(parentFullname: string, text: string) {
    return this.post("/api/comment", {
      thing_id: parentFullname,
      text: text,
      api_type: "json",
    })
  }

  async getPostComments(subreddit: string, postId: string, limit: number = 100): Promise<any[]> {
    try {
      // Reddit API endpoint: /r/{subreddit}/comments/{postId}
      const response = await this.get(`/r/${subreddit}/comments/${postId}`, {
        limit: limit.toString(),
        depth: "10",
        showmore: "false",
        raw_json: "1",
      })

      // Reddit returns [post_listing, comments_listing]
      // We only need the comments (second element)
      if (Array.isArray(response) && response.length > 1) {
        const commentsListing = response[1]
        const topLevelComments = commentsListing?.data?.children || []

        // Recursively extract all comments including nested replies
        const allComments: any[] = []

        const extractComments = (children: any[]) => {
          for (const child of children) {
            if (child.kind === "t1") {
              // t1 is comment type
              const data = child.data
              allComments.push({
                id: data.id,
                name: data.name,
                body: data.body,
                author: data.author,
                score: data.score,
                created: data.created,
                createdUtc: data.created_utc,
                subreddit: data.subreddit,
                parentId: data.parent_id,
                linkId: data.link_id,
                permalink: data.permalink,
              })

              // Recursively extract nested replies
              if (data.replies && typeof data.replies === "object" && data.replies.data?.children) {
                extractComments(data.replies.data.children)
              }
            }
          }
        }

        extractComments(topLevelComments)
        return allComments
      }

      return []
    } catch (error) {
      logger.error("Failed to fetch Reddit comments", {
        subreddit,
        postId,
        error: error instanceof Error ? error.message : String(error),
      })
      return []
    }
  }

  async vote(fullname: string, direction: 1 | 0 | -1) {
    return this.post("/api/vote", {
      id: fullname,
      dir: direction.toString(),
    })
  }

  // Media post submission workflow
  async submitMediaPost(params: SubmitMediaParams): Promise<any> {
    if (!REDDIT_MEDIA_POSTS_ENABLED) {
      throw new Error("Reddit media posts are disabled by feature flag")
    }

    const accessToken = await this.getValidAccessToken()

    // If externalUrl is provided and no bytes, fallback to link post submit
    if (params.externalUrl && !params.bytes) {
      return this.submitPost(params.subreddit, params.title, undefined, params.externalUrl)
    }

    let asset: RedditMediaAsset | undefined
    let uploadUrl: string | undefined

    // Step 1: request upload slot
    const requestAsset = async () => {
      const res = await fetch("https://oauth.reddit.com/api/media/asset.json", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "User-Agent": this.userAgent,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ filepath: params.title, mimetype: params.mimeType }),
      })
      if (!res.ok) {
        const text = await res.text()
        logger.error("Reddit media asset request failed", {
          area: "reddit",
          event: "media_asset_request_failed",
          status: res.status,
          error: text,
        })
        throw new Error("Failed to request media asset")
      }
      const data = await res.json()
      uploadUrl = data.args?.upload_url || data.uploadUrl
      asset = {
        id: data.asset?.id || data.asset,
        state: "new",
        kind: params.mimeType.startsWith("video/") ? "video" : "image",
      }
    }

    // Step 2: upload to S3-style URL
    const uploadAsset = async () => {
      if (!uploadUrl || !params.bytes) return
      const res = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": params.mimeType,
          "Content-Length": params.bytes.byteLength.toString(),
        },
        // Ensure BodyInit type compatibility across runtimes
        body: params.bytes as unknown as ArrayBuffer,
      })
      if (!res.ok && res.status !== 200) {
        const text = await res.text().catch(() => "")
        logger.error("Reddit media upload failed", {
          area: "reddit",
          event: "media_upload_failed",
          status: res.status,
          error: text,
        })
        throw new Error("Failed to upload media bytes")
      }
    }

    // Step 3: submit referencing asset id
    const submitWithAsset = async () => {
      const form: any = {
        sr: params.subreddit,
        title: params.title,
        kind: "link",
        api_type: "json",
      }
      if (asset?.id) {
        form.kind = "image"
        form.media_asset_id = asset.id
      }
      return this.post("/api/submit", form)
    }

    // Step 4: poll asset until ready
    const pollReady = async () => {
      if (!asset?.id) return
      const maxAttempts = 10
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const res = await fetch(`https://oauth.reddit.com/api/media/asset.json?asset=${asset.id}`, {
          headers: { Authorization: `Bearer ${accessToken}`, "User-Agent": this.userAgent },
        })
        if (res.ok) {
          const data = await res.json()
          const state = data.asset?.state || data.state
          if (state === "ready") return
        }
        const backoffMs = (1000 + Math.floor(Math.random() * 2000)) * attempt
        logger.info("Polling media asset not ready", {
          area: "reddit",
          event: "media_poll_retry",
          assetId: asset.id,
          attempt,
          backoffMs,
        })
        await new Promise((r) => setTimeout(r, backoffMs))
      }
      throw new Error("Media asset not ready after polling")
    }

    // Execute with retries on transient errors
    const withRetry = async <T>(fn: () => Promise<T>) => {
      const maxAttempts = 3
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          return await fn()
        } catch (error: any) {
          const retriable = /^(409|429|5\d\d)/.test(error?.status || "") || true
          const backoffMs =
            Math.min(30000, 500 * Math.pow(2, attempt)) + Math.floor(Math.random() * 200)
          logger.warn("Reddit media step failed, retrying", {
            area: "reddit",
            event: "media_retry",
            attempt,
            backoffMs,
            error: error?.message,
          })
          if (attempt === maxAttempts || !retriable) throw error
          await new Promise((r) => setTimeout(r, backoffMs))
        }
      }
      throw new Error("unreachable")
    }

    await withRetry(requestAsset)
    if (params.bytes) {
      await withRetry(uploadAsset)
      await withRetry(pollReady)
    }
    return withRetry(submitWithAsset)
  }
}
