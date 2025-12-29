import type { TwitterAction } from "@squib/db"
import {
  actionsTable,
  agentsTable,
  db,
  eq,
  imageUploadsTable,
  InferSelectModel,
  oauthTokensTable,
  TwitterActionData,
  TwitterAgentSettings,
  TwitterCredentialsOAuth,
  TwitterPostContent,
  TwitterPostData,
} from "@squib/db"
import logger from "@squib/logger"
import { TwitterOAuthClient } from "@squib/twitter-oauth"
import { FullTwitterAgent } from "../../types/agent"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { getSupabase } from "../../utils/getSupabase"
import { stripKnowledgeMarkers } from "../../utils/knowledge"
import { PlatformClient } from "../PlatformClient"
import { TwitterDMClient } from "./dm-client"
import { TwitterFetchClient } from "./fetch"
import { TwitterFollowScheduler } from "./follow-scheduler"
import { TwitterInteractionClient } from "./interaction"
import { TwitterPostClient } from "./post"

export class TwitterClient extends PlatformClient {
  private rateLimitWindow: Map<string, number> = new Map()
  private credentials: TwitterCredentialsOAuth
  private settings: TwitterAgentSettings
  private agentData: FullTwitterAgent
  private oauthClient!: TwitterOAuthClient
  private fetchClient: TwitterFetchClient
  private interactionClient: TwitterInteractionClient
  private postClient!: TwitterPostClient
  private followScheduler!: TwitterFollowScheduler
  private dmClient!: TwitterDMClient
  private proxyConfig: AgentProxyConfig
  private runtime?: any
  private databaseScheduler?: any
  private oauthStatusCache = new Map<
    string,
    { isValid: boolean; lastCheck: number; error?: string }
  >()

  constructor(
    agentData: FullTwitterAgent,
    runtime?: any,
    proxyConfig?: AgentProxyConfig,
    databaseScheduler?: any,
  ) {
    super()
    this.agentData = agentData
    this.credentials = agentData.credentials.data as TwitterCredentialsOAuth
    this.settings = agentData.settings.settings
    this.proxyConfig = proxyConfig || { enabled: false }
    this.runtime = runtime
    this.databaseScheduler = databaseScheduler

    // Ensure we have OAuth credentials
    if (!("oauthData" in this.credentials)) {
      throw new Error("Only OAuth credentials are supported. Please migrate to OAuth 2.0.")
    }

    // OAuth client will be initialized in start() method
    this.fetchClient = new TwitterFetchClient(agentData, runtime, this.proxyConfig)
    this.interactionClient = new TwitterInteractionClient(
      agentData,
      runtime,
      this.fetchClient,
      this.proxyConfig,
    )
    // Post client will be created after OAuth client is initialized
  }

  /**
   * Initialize OAuth client with latest tokens from database
   */
  private async initializeOAuthClient(): Promise<void> {
    try {
      // Load latest tokens from database (single source of truth)
      const latestTokens = await db
        .select()
        .from(oauthTokensTable)
        .where(eq(oauthTokensTable.credentialsId, this.agentData.credentials.id))
        .limit(1)

      if (latestTokens.length === 0) {
        throw new Error("No OAuth tokens found in database")
      }

      const tokens = latestTokens[0]

      // Update local credentials with latest tokens from database
      this.credentials.oauthData.accessToken = tokens.accessToken
      if (tokens.refreshToken) {
        this.credentials.oauthData.refreshToken = tokens.refreshToken
      }
      if (tokens.expiresAt) {
        this.credentials.oauthData.expiresAt = tokens.expiresAt
      }

      logger.info("OAuth credentials loaded from database", {
        context: "TwitterClient.initializeOAuthClient",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        credentialsId: this.agentData.credentials.id,
        clientId: this.credentials.oauthData.clientId,
        twitterUserId: this.credentials.oauthData.userId,
        hasAccessToken: !!this.credentials.oauthData.accessToken,
        hasRefreshToken: !!this.credentials.oauthData.refreshToken,
        expiresAt: this.credentials.oauthData.expiresAt,
        isExpired: new Date(this.credentials.oauthData.expiresAt) <= new Date(),
        timestamp: new Date().toISOString(),
      })

      this.oauthClient = new TwitterOAuthClient(
        this.credentials,
        process.env.TWITTER_CLIENT_SECRET!,
        this.agentData.credentials.id,
        async (refreshedTokens: {
          accessToken: string
          refreshToken?: string
          expiresAt: Date
        }) => {
          // Update tokens in database when refreshed
          await this.updateTokensInDatabase(refreshedTokens)
        },
        async (error: Error) => {
          // Handle OAuth authentication failures
          await this.handleOAuthFailure(error)
        },
      )
    } catch (error) {
      logger.error("Failed to initialize OAuth client", {
        context: "TwitterClient.initializeOAuthClient",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        credentialsId: this.agentData.credentials.id,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })
      throw error
    }
  }

  /**
   * Update OAuth tokens in database when they are refreshed
   * ONLY updates oauthTokensTable - single source of truth
   */
  private async updateTokensInDatabase(tokens: {
    accessToken: string
    refreshToken?: string
    expiresAt: Date
  }): Promise<void> {
    try {
      logger.info("Updating OAuth tokens in database", {
        context: "TwitterClient.updateTokensInDatabase",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        credentialsId: this.agentData.credentials.id,
        hasAccessToken: !!tokens.accessToken,
        hasRefreshToken: !!tokens.refreshToken,
        newExpiresAt: tokens.expiresAt.toISOString(),
        timestamp: new Date().toISOString(),
      })

      const result = await db
        .update(oauthTokensTable)
        .set({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresAt: tokens.expiresAt,
          updatedAt: new Date(),
        })
        .where(eq(oauthTokensTable.credentialsId, this.agentData.credentials.id))
        .returning({ id: oauthTokensTable.id })

      logger.info("Database update result", {
        context: "TwitterClient.updateTokensInDatabase",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        rowsUpdated: result.length,
        updatedId: result[0]?.id,
        timestamp: new Date().toISOString(),
      })

      if (result.length === 0) {
        logger.error("No rows updated in oauth_tokens table", {
          context: "TwitterClient.updateTokensInDatabase",
          agentId: this.agentData.id,
          userId: this.agentData.userId,
          credentialsId: this.agentData.credentials.id,
          timestamp: new Date().toISOString(),
        })
        // Try to find what credentials exist
        const existingOAuthTokens = await db
          .select({ id: oauthTokensTable.id, credentialsId: oauthTokensTable.credentialsId })
          .from(oauthTokensTable)
          .limit(5)
        logger.error("Existing OAuth token records", {
          context: "TwitterClient.updateTokensInDatabase",
          agentId: this.agentData.id,
          userId: this.agentData.userId,
          records: existingOAuthTokens,
          timestamp: new Date().toISOString(),
        })
        throw new Error("Failed to update OAuth tokens in database")
      }

      // Update local credentials to reflect new tokens (keep in sync)
      const oldRefreshToken = this.credentials.oauthData.refreshToken
      this.credentials.oauthData.accessToken = tokens.accessToken
      if (tokens.refreshToken) {
        this.credentials.oauthData.refreshToken = tokens.refreshToken
      }
      this.credentials.oauthData.expiresAt = tokens.expiresAt

      logger.info("OAuth tokens updated in database and local credentials", {
        context: "TwitterClient.updateTokensInDatabase",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        hasNewRefreshToken: !!tokens.refreshToken,
        newExpiresAt: tokens.expiresAt.toISOString(),
        refreshTokenChanged: tokens.refreshToken !== oldRefreshToken,
        dbRowsUpdated: result.length,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      logger.error("Failed to update OAuth tokens in database", {
        context: "TwitterClient.updateTokensInDatabase",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        credentialsId: this.agentData.credentials.id,
        hasAccessToken: !!tokens.accessToken,
        hasRefreshToken: !!tokens.refreshToken,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })
      throw error // Re-throw to prevent silent failures
    }
  }

  /**
   * Handle OAuth authentication failures - TRY REFRESH FIRST before marking for re-authentication
   */
  private async handleOAuthFailure(error: Error): Promise<void> {
    let failureError: Error = error instanceof Error ? error : new Error(String(error))
    const initialAuthFailure = this.isActualAuthFailure(failureError)

    logger.error("OAuth error detected - attempting refresh before marking for re-auth", {
      context: "TwitterClient.handleOAuthFailure",
      agentId: this.agentData.id,
      userId: this.agentData.userId,
      credentialsId: this.agentData.credentials.id,
      error: failureError.message,
      timestamp: new Date().toISOString(),
    })

    // FIRST: Try to refresh the token if we have a refresh token
    if (this.credentials.oauthData.refreshToken && !initialAuthFailure) {
      try {
        logger.info("🔄 Attempting token refresh before clearing tokens...", {
          agentId: this.agentData.id,
          hasRefreshToken: !!this.credentials.oauthData.refreshToken,
        })

        await this.oauthClient.refreshAccessTokenInternal()

        // If refresh succeeds, DON'T clear tokens - just log and return
        logger.info("✅ Token refresh successful - tokens preserved, agent can continue", {
          agentId: this.agentData.id,
          timestamp: new Date().toISOString(),
        })
        return // ✅ KEEP TOKENS - refresh worked, no need for re-auth
      } catch (refreshError) {
        logger.error("❌ Token refresh failed during handleOAuthFailure", {
          agentId: this.agentData.id,
          originalError: failureError.message,
          refreshError: refreshError instanceof Error ? refreshError.message : String(refreshError),
          timestamp: new Date().toISOString(),
        })

        // Only NOW check if it's truly an auth failure requiring re-auth
        const refreshAuthFailure = this.isActualAuthFailure(refreshError)
        if (!refreshAuthFailure) {
          logger.warn(
            "⚠️ Refresh failed but not due to auth - preserving tokens, agent may recover",
            {
              agentId: this.agentData.id,
              refreshError:
                refreshError instanceof Error ? refreshError.message : String(refreshError),
            },
          )
          return // ✅ KEEP TOKENS - might be temporary issue
        }

        // If refresh failed due to actual auth issues, proceed to clear tokens
        logger.error(
          "🚨 Confirmed auth failure after refresh attempt - proceeding to clear tokens",
          {
            agentId: this.agentData.id,
            refreshError:
              refreshError instanceof Error ? refreshError.message : String(refreshError),
          },
        )

        failureError =
          refreshError instanceof Error ? refreshError : new Error(String(refreshError))
      }
    } else {
      if (!this.credentials.oauthData.refreshToken) {
        logger.warn("⚠️ No refresh token available - cannot attempt refresh", {
          agentId: this.agentData.id,
        })
      } else if (initialAuthFailure) {
        logger.info("Detected definitive auth failure - skipping additional refresh attempt", {
          agentId: this.agentData.id,
        })
      }
    }

    // ONLY NOW clear tokens and mark for re-auth (after refresh attempt failed)
    try {
      logger.error("🚨 Confirmed OAuth failure - marking agent for re-authentication", {
        context: "TwitterClient.handleOAuthFailure",
        agentId: this.agentData.id,
        error: failureError.message,
      })

      // Stop the entire runtime to prevent further failed requests
      if (this.runtime && typeof this.runtime.stop === "function") {
        await this.runtime.stop()
      } else {
        await this.stop()
      }

      // Update agent status to indicate OAuth re-authentication needed
      await db
        .update(agentsTable)
        .set({
          status: "stopped",
          statusReason: "OAuth re-authentication required: " + error.message,
          lastActivity: new Date(),
        })
        .where(eq(agentsTable.id, this.agentData.id))

      // ONLY NOW clear tokens (after refresh failed)
      await db
        .update(oauthTokensTable)
        .set({
          accessToken: "", // Clear invalid access token
          refreshToken: null, // Clear invalid refresh token
          expiresAt: new Date(0), // Set to epoch to indicate expired
          updatedAt: new Date(),
        })
        .where(eq(oauthTokensTable.credentialsId, this.agentData.credentials.id))

      logger.error(
        "🚨 Agent stopped and marked for OAuth re-authentication. User must re-authenticate via OAuth flow.",
      )

      // Real-time notification to frontend
      try {
        const supabase = getSupabase()
        await supabase.channel(`oauth-failure-${this.agentData.userId}`).send({
          type: "broadcast",
          event: "oauth_failure",
          payload: {
            agentId: this.agentData.id,
            error: failureError.message,
            needsReauth: true,
            timestamp: new Date().toISOString(),
          },
        })

        logger.info("🔔 Real-time OAuth failure notification sent to frontend", {
          context: "TwitterClient.handleOAuthFailure",
          agentId: this.agentData.id,
          userId: this.agentData.userId,
          timestamp: new Date().toISOString(),
        })
      } catch (broadcastError) {
        logger.error("❌ Failed to send OAuth failure broadcast:", broadcastError)
      }

      // Send re-authentication email notification
      if (this.agentData.userId) {
        try {
          const { sendReauthNotification } = await import("../../utils/sendReauthNotification")
          await sendReauthNotification(
            this.agentData.userId,
            this.agentData.id,
            "twitter",
            "reauth_needed",
            failureError.message,
          )
        } catch (emailError) {
          logger.error("Failed to send reauth notification email:", emailError)
        }
      } else {
        logger.warn("Cannot send reauth notification email: agent has no userId", {
          agentId: this.agentData.id,
        })
      }
    } catch (dbError) {
      logger.error("❌ Failed to handle OAuth failure:", dbError)
    }
  }

  /**
   * Determines if an error is an actual authentication failure requiring re-auth
   */
  private isActualAuthFailure(error: any): boolean {
    const errorMessage = (error?.message || "").toLowerCase()
    const errorDescription = (error?.error_description || error?.description || "").toLowerCase()
    const errorCode = (error?.error || "").toLowerCase()
    const status = typeof error?.status === "number" ? error.status : undefined
    const code = typeof error?.code === "string" ? error.code.toLowerCase() : undefined
    const combinedMessage = `${errorMessage} ${errorDescription} ${errorCode} ${code}`.trim()
    logger.debug("TwitterClient.isActualAuthFailure", {
      errorMessage,
      errorDescription,
      errorCode,
      code,
      status,
      combinedMessage,
    })

    const patterns = [
      "invalid_token",
      "token_expired",
      "invalid_grant",
      "invalid_client",
      "token_revoked",
      "authorization_revoked",
      "invalid_request",
      "invalid oauth request parameters",
      "oauth validation failed",
    ]

    const matched = patterns.some((pattern) => combinedMessage.includes(pattern))

    if (matched) {
      return true
    }

    // Treat invalid_request responses from Twitter token refresh as auth failures
    if (
      status === 400 &&
      (errorCode === "invalid_request" || errorMessage.includes("invalid oauth request parameters"))
    ) {
      logger.warn(
        "TwitterClient.isActualAuthFailure forcing reauth due to status 400 invalid_request",
        {
          status,
          errorCode,
          errorMessage,
          errorDescription,
        },
      )
      return true
    }

    return false
  }

  async authenticate(): Promise<boolean> {
    try {
      logger.info("Authenticating Twitter client using OAuth...")
      // For OAuth, we don't need to authenticate - the tokens handle that
      this.isAuthenticated = true
      logger.info("Successfully authenticated Twitter client using OAuth")
      return true
    } catch (error) {
      logger.error("Authentication error:", error)
      throw error
    }
  }

  async isValid(): Promise<boolean> {
    try {
      if (!this.isAuthenticated) {
        return false
      }

      // For OAuth, we can make a simple API call to validate
      try {
        const userId = this.oauthClient.getCurrentUserId()
        return !!userId
      } catch (error) {
        logger.error("OAuth validation failed:", error)
        return false
      }
    } catch (error) {
      logger.error("Twitter validation check failed:", error)
      return false
    }
  }

  async start(): Promise<void> {
    // Initialize OAuth client with latest tokens from database
    await this.initializeOAuthClient()

    // Validate OAuth tokens immediately on startup - this will trigger oauth failure handling if tokens are invalid
    try {
      logger.info("Validating OAuth tokens on startup", {
        context: "TwitterClient.start",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        timestamp: new Date().toISOString(),
      })
      await this.oauthClient.ensureValidToken()
      logger.info("OAuth token validation successful on startup", {
        context: "TwitterClient.start",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      logger.error("OAuth token validation failed on startup", {
        context: "TwitterClient.start",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        error: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString(),
      })
      // The onAuthFailure callback will handle the failure - we should stop startup
      throw new Error(
        `OAuth validation failed: ${error instanceof Error ? error.message : String(error)}`,
      )
    }

    // Create post client now that OAuth client is ready
    this.postClient = new TwitterPostClient(
      this.agentData,
      this.runtime,
      this.oauthClient,
      this.databaseScheduler,
    )

    // Create follow scheduler now that OAuth client is ready
    this.followScheduler = new TwitterFollowScheduler(this.agentData, this.oauthClient)

    // Create DM client now that OAuth client is ready
    this.dmClient = new TwitterDMClient(
      this.agentData,
      this.runtime,
      this.oauthClient,
      this,
      this.proxyConfig,
    )

    if (!this.isAuthenticated) {
      const authenticated = await this.authenticate()
      if (!authenticated) {
        throw new Error("Failed to authenticate Twitter client")
      }
    }

    // OAuth-based posting is handled directly by TwitterClient, no separate post client needed
    if (this.settings.postBehavior === "disabled") {
      logger.info("Post behavior is disabled")
    }

    await this.fetchClient.initialize()
    await this.interactionClient.initialize()
    await this.postClient.initialize()
    await this.followScheduler.initialize()
    await this.dmClient.initialize()

    const enabledTimelines = this.settings.timelines?.filter((t) => t.enabled) || []
    logger.info(
      `Found ${enabledTimelines.length} enabled timelines: ${enabledTimelines.map((t) => t.name).join(", ")}`,
    )

    if (this.settings.timelines && this.settings.timelines.some((t) => t.enabled)) {
      logger.info("Starting fetch and interaction clients...")
      await this.fetchClient.start()
      logger.info("Fetch client started, now starting interaction client...")
      await this.interactionClient.start()
      logger.info("Interaction client started successfully")
    } else {
      logger.info("No timelines configured, skipping fetch and interaction clients")
    }

    // Start post client if posting is enabled
    if (this.settings.postBehavior !== "disabled") {
      logger.info("Starting post client...")
      await this.postClient.start()
      logger.info("Post client started successfully")
    } else {
      logger.info("Post behavior is disabled - skipping post client")
    }

    // Start follow scheduler (it will check if enabled internally)
    logger.info("Starting follow scheduler...")
    await this.followScheduler.start()
    logger.info("Follow scheduler initialization complete")

    // Start DM client (it will check if enabled internally)
    logger.info("Starting DM client...")
    await this.dmClient.start()
    logger.info("DM client initialization complete")

    logger.info("Twitter client started successfully")
  }

  async stop(): Promise<void> {
    // Stop all clients
    await this.fetchClient.stop()
    await this.interactionClient.stop()
    if (this.postClient) {
      await this.postClient.stop()
    }
    if (this.followScheduler) {
      await this.followScheduler.stop()
    }
    if (this.dmClient) {
      await this.dmClient.stop()
    }

    this.isAuthenticated = false
    this.rateLimitWindow.clear()

    logger.info("Twitter client stopped")
  }

  /**
   * Get the OAuth client
   */
  getOAuthClient(): TwitterOAuthClient {
    return this.oauthClient
  }

  /**
   * Check if this client is using OAuth credentials (always true now)
   */
  isUsingOAuth(): boolean {
    return true
  }

  /**
   * Upload images from database IDs and return Twitter media IDs
   */
  async uploadImagesFromIds(imageIds: string[]): Promise<string[]> {
    if (!imageIds || imageIds.length === 0) {
      return []
    }

    const mediaIds: string[] = []

    for (const imageId of imageIds) {
      try {
        // Get image from database
        const image = await db.query.imageUploadsTable.findFirst({
          where: eq(imageUploadsTable.id, imageId),
        })

        if (!image || !image.path) {
          logger.warn(`Image not found or missing path for ID: ${imageId}`)
          continue
        }

        // Check if URL is accessible (not localhost when in production)
        if (image.path.includes("127.0.0.1") || image.path.includes("localhost")) {
          logger.warn(`Skipping localhost image URL that may not be accessible: ${image.path}`)
          continue
        }

        // Upload to Twitter
        const mediaId = await this.oauthClient.uploadMediaFromUrl(image.path)
        mediaIds.push(mediaId)
        logger.info(`Successfully uploaded image ${imageId} to Twitter, media_id: ${mediaId}`)
      } catch (error) {
        logger.error(`Failed to upload image ${imageId}:`, error)
        // Continue with other images even if one fails
      }
    }

    return mediaIds
  }

  /**
   * Create a tweet using OAuth
   */
  async createTweet(
    text: string,
    mediaIds?: string[],
    replyToTweetId?: string,
    quoteTweetId?: string,
  ): Promise<any> {
    const sanitizedText = stripKnowledgeMarkers(text)
    return await this.oauthClient.createTweet(sanitizedText, mediaIds, replyToTweetId, quoteTweetId)
  }

  /**
   * Create a tweet with images from database IDs
   */
  async createTweetWithImages(
    text: string,
    imageIds?: string[],
    replyToTweetId?: string,
    quoteTweetId?: string,
  ): Promise<any> {
    // Upload images first if provided
    let mediaIds: string[] = []
    if (imageIds && imageIds.length > 0) {
      mediaIds = await this.uploadImagesFromIds(imageIds)
    }

    // Create tweet with uploaded media
    const sanitizedText = stripKnowledgeMarkers(text)
    return await this.oauthClient.createTweet(sanitizedText, mediaIds, replyToTweetId, quoteTweetId)
  }

  /**
   * Upload media from URL
   */
  async uploadMediaFromUrl(
    url: string,
    mediaCategory: "tweet_image" | "tweet_video" = "tweet_image",
  ): Promise<string> {
    return await this.oauthClient.uploadMediaFromUrl(url, mediaCategory)
  }

  /**
   * Like a tweet using OAuth
   */
  async likeTweet(tweetId: string): Promise<any> {
    return await this.oauthClient.likeTweet(tweetId)
  }

  /**
   * Retweet using OAuth
   */
  async retweet(tweetId: string): Promise<any> {
    return await this.oauthClient.retweet(tweetId)
  }

  private ensureAuthenticated(): void {
    if (!this.isAuthenticated) {
      logger.error(`Twitter client is not authenticated, shutting down agent:${this.agentData.id}`)
      this.stop()
    }
  }

  async approveAction(
    action: InferSelectModel<typeof actionsTable>,
  ): Promise<{ success: boolean; rateLimited?: boolean; resetAt?: number } | void> {
    if (action.type === "dm") {
      return await this.dmClient.sendDM(action.id)
    }
    this.ensureAuthenticated()
    if (action.client !== "twitter") {
      throw new Error(
        "Action routed to incorred client, this is twitter but action isnt for twitter",
      )
    }

    // Validate OAuth status before attempting to execute action
    logger.info("Validating OAuth before action approval", {
      context: "TwitterClient.approveAction",
      actionId: action.id,
      agentId: this.agentData.id,
      timestamp: new Date().toISOString(),
    })

    try {
      await this.oauthClient.ensureValidToken()
      logger.info("OAuth validation successful for action approval", {
        context: "TwitterClient.approveAction",
        actionId: action.id,
        agentId: this.agentData.id,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      logger.error("OAuth validation failed during action approval", {
        context: "TwitterClient.approveAction",
        actionId: action.id,
        agentId: this.agentData.id,
        error: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString(),
      })

      // The onAuthFailure callback should have been triggered by ensureValidToken
      // Re-throw the error to prevent action execution
      throw new Error(
        `OAuth re-authentication required: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
    let actionData = { ...action, data: action.data as TwitterActionData }
    const originalArticleMetadata = (actionData.data as any).articleMetadata

    if (actionData.data.type === "dm") {
      await this.dmClient.sendDM(action.id)
      return
    }
    if (actionData.data.type === "post") {
      // Use post client for approved post actions
      const postData = actionData.data as TwitterPostData

      // Check if a variation is selected and use that content instead
      let content = postData.content as TwitterPostContent
      const selectedIndex = (postData as any).selectedIndex ?? 0

      if (postData.variations && postData.variations[selectedIndex]) {
        const variation = postData.variations[selectedIndex]
        if (variation && variation.content) {
          content = { type: "text", text: variation.content }
        }
      }

      const imageData = postData.imageData // Extract imageData from the action

      // Get memory ID if it was stored during action creation
      const memoryId = await this.runtime?.getCache(`action_memory_${action.id}`)

      logger.info("🔄 Processing approved post action:", {
        actionId: action.id,
        hasImageData: !!imageData,
        imageCount: imageData?.length || 0,
        imageIds: imageData?.map((img) => img.id) || [],
      })

      const result = await this.postClient.sendPost(content, memoryId, action.id, imageData)

      // Increment post counter after successful approval
      this.postClient.incrementPostCounter()

      // Update action data with result
      actionData.data.posted = result
    } else {
      await this.interactionClient.sendAction(actionData.data)
    }

    const updatedData: TwitterAction = {
      client: "twitter",
      ...actionData.data,
      ...(actionData.data.type === "post" && originalArticleMetadata
        ? { articleMetadata: originalArticleMetadata }
        : {}),
    } as TwitterAction

    await db
      .update(actionsTable)
      .set({
        status: "approved",
        data: updatedData as any,
      })
      .where(eq(actionsTable.id, action.id))
  }

  async createPost(
    context: string,
    imageIds: string[],
    generateVariations: boolean = false,
    analyzeImages: boolean = false,
    actionId?: string,
    generateAIImages: boolean = false,
    aiImageCount: number = 1,
    aiImageModel:
      | "dall-e-3"
      | "gpt-image-1"
      | "flux-pro"
      | "flux-dev"
      | "flux-schnell" = "dall-e-3",
    customImagePrompt: string = "",
    knowledgeGroundingEnabled?: boolean,
    knowledgeGroundingMode: "loose" | "strict" = "loose",
    ephemeralContext?: string,
    urlContext?: string,
    videoIds: string[] = [],
  ): Promise<{ actionId: string; variations?: any[]; post: string } | null> {
    // Use the AI-powered post client for manual post creation
    return await this.postClient.manualCreatePost(
      context,
      imageIds,
      generateVariations,
      analyzeImages,
      actionId,
      generateAIImages,
      aiImageCount,
      aiImageModel,
      customImagePrompt,
      knowledgeGroundingEnabled,
      knowledgeGroundingMode,
      ephemeralContext,
      urlContext,
      videoIds, // Pass video IDs
    )
  }

  // Public methods for monitoring fetch and interaction clients
  getFetchClientStats(): {
    isRunning: boolean
    seenTweetCount: number
    homeCursor: string | null
    followingCursor: string | null
  } {
    return this.fetchClient.getStats()
  }

  getInteractionClientStats(): {
    isRunning: boolean
    queueSize: number
    rateLimits: any
  } {
    return this.interactionClient.getStats()
  }

  // Manual triggers for testing/debugging
  async triggerFetch(): Promise<void> {
    await this.fetchClient.triggerFetch()
  }

  async triggerInteractionProcessing(): Promise<void> {
    await this.interactionClient.triggerProcessing()
  }

  async triggerInteractionExecution(): Promise<void> {
    await this.interactionClient.triggerExecution()
  }

  async generateReplyVariations(
    actionId: string,
    existingContent: string,
  ): Promise<{ variations: any[] } | null> {
    return await this.interactionClient.generateReplyVariations(actionId, existingContent)
  }

  async generateQuoteVariations(
    actionId: string,
    existingContent: string,
  ): Promise<{ variations: any[] } | null> {
    return await this.interactionClient.generateQuoteVariations(actionId, existingContent)
  }

  async generateDMVariations(
    actionId: string,
    existingContent: string,
  ): Promise<{ variations: any[] } | null> {
    return await this.dmClient.generateDMVariations(actionId, existingContent)
  }

  async discoverDMTargets(listId: string): Promise<void> {
    return await this.dmClient.discoverTargetsFromTimeline(listId)
  }

  /**
   * Validate OAuth status with caching to prevent excessive API calls
   */
  async validateOAuthStatus(agentId: string): Promise<{ isValid: boolean; error?: string }> {
    const cacheKey = `oauth_${agentId}`
    const cached = this.oauthStatusCache.get(cacheKey)
    const now = Date.now()

    // Use cached result if less than 30 seconds old
    if (cached && now - cached.lastCheck < 30000) {
      logger.info("Using cached OAuth validation result", {
        context: "TwitterClient.validateOAuthStatus",
        agentId,
        isValid: cached.isValid,
        cacheAge: now - cached.lastCheck,
        timestamp: new Date().toISOString(),
      })
      return { isValid: cached.isValid, error: cached.error }
    }

    try {
      logger.info("Performing fresh OAuth validation", {
        context: "TwitterClient.validateOAuthStatus",
        agentId,
        timestamp: new Date().toISOString(),
      })

      await this.oauthClient.ensureValidToken()
      this.oauthStatusCache.set(cacheKey, { isValid: true, lastCheck: now })

      logger.info("OAuth validation successful", {
        context: "TwitterClient.validateOAuthStatus",
        agentId,
        timestamp: new Date().toISOString(),
      })

      return { isValid: true }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "OAuth validation failed"
      this.oauthStatusCache.set(cacheKey, {
        isValid: false,
        lastCheck: now,
        error: errorMessage,
      })

      logger.error("OAuth validation failed", {
        context: "TwitterClient.validateOAuthStatus",
        agentId,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      })

      return { isValid: false, error: errorMessage }
    }
  }
}
