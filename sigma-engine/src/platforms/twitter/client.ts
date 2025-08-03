import { PlatformClient } from "../PlatformClient"
import logger from "@squib/logger"
import {
  actionsTable,
  agentsTable,
  db,
  eq,
  InferSelectModel,
  TwitterActionData,
  TwitterAgentSettings,
  TwitterCredentialsOAuth,
  TwitterPostContent,
  imageUploadsTable,
  TwitterPostData,
} from "@squib/db"
import { FullTwitterAgent } from "../../types/agent"
import { TwitterFetchClient } from "./fetch"
import { TwitterInteractionClient } from "./interaction"
import { TwitterPostClient } from "./post"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { TwitterOAuthClient } from "@squib/twitter-oauth"
import { oauthTokensTable } from "@squib/db"

export class TwitterClient extends PlatformClient {
  private rateLimitWindow: Map<string, number> = new Map()
  private credentials: TwitterCredentialsOAuth
  private settings: TwitterAgentSettings
  private agentData: FullTwitterAgent
  private oauthClient: TwitterOAuthClient
  private fetchClient: TwitterFetchClient
  private interactionClient: TwitterInteractionClient
  private postClient: TwitterPostClient
  private proxyConfig: AgentProxyConfig
  private runtime?: any

  constructor(agentData: FullTwitterAgent, runtime?: any, proxyConfig?: AgentProxyConfig, databaseScheduler?: any) {
    super()
    this.agentData = agentData
    this.credentials = agentData.credentials.data as TwitterCredentialsOAuth
    this.settings = agentData.settings.settings
    this.proxyConfig = proxyConfig || { enabled: false }
    this.runtime = runtime

    // Ensure we have OAuth credentials
    if (!('oauthData' in this.credentials)) {
      throw new Error('Only OAuth credentials are supported. Please migrate to OAuth 2.0.')
    }

    // Debug OAuth credentials
    console.log('🔑 OAuth credentials loaded:', {
      credentialsId: agentData.credentials.id,
      clientId: this.credentials.oauthData.clientId,
      userId: this.credentials.oauthData.userId,
      hasAccessToken: !!this.credentials.oauthData.accessToken,
      hasRefreshToken: !!this.credentials.oauthData.refreshToken,
      expiresAt: this.credentials.oauthData.expiresAt,
      isExpired: new Date(this.credentials.oauthData.expiresAt) <= new Date()
    })

    this.oauthClient = new TwitterOAuthClient(
      this.credentials,
      process.env.TWITTER_CLIENT_SECRET!,
      agentData.credentials.id,
      async (tokens: { accessToken: string; refreshToken?: string; expiresAt: Date }) => {
        // Update tokens in database when refreshed
        await this.updateTokensInDatabase(tokens)
      },
      async (error: Error) => {
        // Handle OAuth authentication failures
        await this.handleOAuthFailure(error)
      }
    )

    this.fetchClient = new TwitterFetchClient(agentData, runtime, this.proxyConfig)
    this.interactionClient = new TwitterInteractionClient(
      agentData,
      runtime,
      this.fetchClient,
      this.proxyConfig,
    )
    this.postClient = new TwitterPostClient(agentData, runtime, this.oauthClient, databaseScheduler)
  }

  /**
   * Update OAuth tokens in database when they are refreshed
   */
  private async updateTokensInDatabase(tokens: { accessToken: string; refreshToken?: string; expiresAt: Date }): Promise<void> {
    try {
      logger.info("🔄 Updating OAuth tokens in database...", {
        credentialsId: this.agentData.credentials.id,
        hasAccessToken: !!tokens.accessToken,
        hasRefreshToken: !!tokens.refreshToken,
        newExpiresAt: tokens.expiresAt.toISOString(),
        accessTokenPrefix: tokens.accessToken.substring(0, 10) + '...',
        refreshTokenPrefix: tokens.refreshToken?.substring(0, 10) + '...'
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
      
      logger.info("🔄 Database update result:", {
        rowsUpdated: result.length,
        updatedId: result[0]?.id
      })

      if (result.length === 0) {
        logger.error("❌ No rows updated in oauth_tokens table! This means the credentials ID might be wrong.")
        // Try to find what credentials exist
        const existingOAuthTokens = await db
          .select({ id: oauthTokensTable.id, credentialsId: oauthTokensTable.credentialsId })
          .from(oauthTokensTable)
          .limit(5)
        logger.error("❌ Existing OAuth token records:", existingOAuthTokens)
      }
      
      // Update local credentials to reflect new tokens
      if (this.credentials && 'oauthData' in this.credentials) {
        const oldRefreshToken = this.credentials.oauthData.refreshToken
        this.credentials.oauthData.accessToken = tokens.accessToken
        if (tokens.refreshToken) {
          this.credentials.oauthData.refreshToken = tokens.refreshToken
        }
        this.credentials.oauthData.expiresAt = tokens.expiresAt
        
        logger.info("✅ OAuth tokens updated in database and local credentials", {
          hasNewRefreshToken: !!tokens.refreshToken,
          newExpiresAt: tokens.expiresAt.toISOString(),
          refreshTokenChanged: tokens.refreshToken !== oldRefreshToken,
          dbRowsUpdated: result.length
        })

        // Also reload the credentials from database to ensure consistency
        await this.reloadCredentialsFromDatabase()
        
        // CRITICAL: Update the OAuth client with the new refresh token
        await this.updateOAuthClientTokens(tokens)
      } else {
        logger.info("✅ OAuth tokens updated in database only", {
          dbRowsUpdated: result.length
        })
      }
    } catch (error) {
      logger.error("❌ Failed to update OAuth tokens in database:", error)
      logger.error("❌ Database update error details:", {
        credentialsId: this.agentData.credentials.id,
        hasAccessToken: !!tokens.accessToken,
        hasRefreshToken: !!tokens.refreshToken,
        errorMessage: error instanceof Error ? error.message : 'Unknown error'
      })
      throw error // Re-throw to prevent silent failures
    }
  }

  /**
   * Reload credentials from database to ensure consistency
   */
  private async reloadCredentialsFromDatabase(): Promise<void> {
    try {
      const latestOAuthTokens = await db
        .select()
        .from(oauthTokensTable)
        .where(eq(oauthTokensTable.credentialsId, this.agentData.credentials.id))
        .limit(1)

      if (latestOAuthTokens.length > 0 && this.credentials && 'oauthData' in this.credentials) {
        const latestTokens = latestOAuthTokens[0]
        
        logger.info("🔄 Reloading credentials from database:", {
          oldAccessTokenPrefix: this.credentials.oauthData.accessToken.substring(0, 10) + '...',
          newAccessTokenPrefix: latestTokens.accessToken.substring(0, 10) + '...',
          oldRefreshTokenPrefix: this.credentials.oauthData.refreshToken?.substring(0, 10) + '...',
          newRefreshTokenPrefix: latestTokens.refreshToken?.substring(0, 10) + '...',
          oldExpiresAt: this.credentials.oauthData.expiresAt,
          newExpiresAt: latestTokens.expiresAt
        })

        // Update local credentials with latest from database
        this.credentials.oauthData.accessToken = latestTokens.accessToken
        if (latestTokens.refreshToken) {
          this.credentials.oauthData.refreshToken = latestTokens.refreshToken
        }
        if (latestTokens.expiresAt) {
          this.credentials.oauthData.expiresAt = latestTokens.expiresAt
        }

        logger.info("✅ Credentials reloaded from database")
      } else {
        logger.warn("⚠️ No OAuth tokens found in database for credentials ID:", this.agentData.credentials.id)
      }
    } catch (error) {
      logger.error("❌ Failed to reload credentials from database:", error)
    }
  }

  /**
   * Update the OAuth client instance with new tokens after refresh
   * This is CRITICAL because the OAuth client holds tokens in memory
   */
  private async updateOAuthClientTokens(tokens: { accessToken: string; refreshToken?: string; expiresAt: Date }): Promise<void> {
    try {
      logger.info("🔄 Updating OAuth client with refreshed tokens...")
      
      // Create a new OAuth client with the updated credentials
      const updatedCredentials = { ...this.credentials }
      if ('oauthData' in updatedCredentials) {
        updatedCredentials.oauthData.accessToken = tokens.accessToken
        if (tokens.refreshToken) {
          updatedCredentials.oauthData.refreshToken = tokens.refreshToken
        }
        updatedCredentials.oauthData.expiresAt = tokens.expiresAt
      }

      // Replace the OAuth client with a new instance using updated tokens
      this.oauthClient = new TwitterOAuthClient(
        updatedCredentials as TwitterCredentialsOAuth,
        process.env.TWITTER_CLIENT_SECRET!,
        this.agentData.credentials.id,
        async (refreshedTokens: { accessToken: string; refreshToken?: string; expiresAt: Date }) => {
          // Update tokens in database when refreshed
          await this.updateTokensInDatabase(refreshedTokens)
        },
        async (error: Error) => {
          // Handle OAuth authentication failures
          await this.handleOAuthFailure(error)
        }
      )

      logger.info("✅ OAuth client updated with new tokens", {
        hasNewRefreshToken: !!tokens.refreshToken,
        newExpiresAt: tokens.expiresAt.toISOString()
      })
    } catch (error) {
      logger.error("❌ Failed to update OAuth client with new tokens:", error)
    }
  }

  /**
   * Handle OAuth authentication failures by marking agent for re-authentication
   */
  private async handleOAuthFailure(error: Error): Promise<void> {
    console.log("🔥 handleOAuthFailure called!", {
      agentId: this.agentData.id,
      credentialsId: this.agentData.credentials.id,
      error: error.message,
      hasRuntime: !!this.runtime
    })
    
    try {
      logger.error("🚨 OAuth authentication failed - marking agent for re-authentication", {
        agentId: this.agentData.id,
        credentialsId: this.agentData.credentials.id,
        error: error.message
      })

      // Stop the entire runtime to prevent further failed requests and update AgentManager state
      if (this.runtime && typeof this.runtime.stop === 'function') {
        await this.runtime.stop()
      } else {
        // Fallback to stopping just the client if runtime is not available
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

      // Mark credentials as needing re-authentication by clearing tokens
      await db
        .update(oauthTokensTable)
        .set({
          accessToken: "", // Clear invalid access token
          refreshToken: null, // Clear invalid refresh token
          expiresAt: new Date(0), // Set to epoch to indicate expired
          updatedAt: new Date(),
        })
        .where(eq(oauthTokensTable.credentialsId, this.agentData.credentials.id))

      logger.error("🚨 Agent stopped and marked for OAuth re-authentication. User must re-authenticate via OAuth flow.")

      // TODO: In the future, we could send a notification to the user or trigger a re-auth flow
      // For now, the frontend will detect the agent status and guide the user to re-authenticate
      
    } catch (dbError) {
      logger.error("❌ Failed to handle OAuth failure:", dbError)
    }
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
    
    const enabledTimelines = this.settings.timelines?.filter((t) => t.enabled) || []
    logger.info(`Found ${enabledTimelines.length} enabled timelines: ${enabledTimelines.map(t => t.name).join(', ')}`)
    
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

    logger.info("Twitter client started successfully")
  }

  async stop(): Promise<void> {
    // Stop all clients
    await this.fetchClient.stop()
    await this.interactionClient.stop()
    await this.postClient.stop()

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
        if (image.path.includes('127.0.0.1') || image.path.includes('localhost')) {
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
  async createTweet(text: string, mediaIds?: string[], replyToTweetId?: string, quoteTweetId?: string): Promise<any> {
    return await this.oauthClient.createTweet(text, mediaIds, replyToTweetId, quoteTweetId)
  }

  /**
   * Create a tweet with images from database IDs
   */
  async createTweetWithImages(text: string, imageIds?: string[], replyToTweetId?: string, quoteTweetId?: string): Promise<any> {
    // Upload images first if provided
    let mediaIds: string[] = []
    if (imageIds && imageIds.length > 0) {
      mediaIds = await this.uploadImagesFromIds(imageIds)
    }
    
    // Create tweet with uploaded media
    return await this.oauthClient.createTweet(text, mediaIds, replyToTweetId, quoteTweetId)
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

  async approveAction(action: InferSelectModel<typeof actionsTable>): Promise<void> {
    this.ensureAuthenticated()
    if (action.data.client !== "twitter" || action.client !== "twitter") {
      throw new Error(
        "Action routed to incorred client, this is twitter but action isnt for twitter",
      )
    }
    let actionData = { ...action, data: action.data as TwitterActionData }
    if (actionData.data.type === "post") {
      // Use post client for approved post actions
      const postData = actionData.data as TwitterPostData
      const content = postData.content as TwitterPostContent
      const imageData = postData.imageData // Extract imageData from the action

      // Get memory ID if it was stored during action creation
      const memoryId = await this.runtime?.getCache(`action_memory_${action.id}`)
      
      console.log("🔄 Processing approved post action:", {
        actionId: action.id,
        hasImageData: !!imageData,
        imageCount: imageData?.length || 0,
        imageIds: imageData?.map(img => img.id) || []
      })
      
      const result = await this.postClient.sendPost(content, memoryId, action.id, imageData)
      
      // Update action data with result
      actionData.data.posted = result
    } else {
      await this.interactionClient.sendAction(actionData.data)
    }

    await db
      .update(actionsTable)
      .set({
        status: "approved",
        data: {
          client: "twitter",
          ...actionData.data,
        },
      })
      .where(eq(actionsTable.id, action.id))
  }

  async createPost(context: string, imageIds: string[]): Promise<void> {
    // Use the AI-powered post client for manual post creation
    await this.postClient.manualCreatePost(context, imageIds)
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
}
