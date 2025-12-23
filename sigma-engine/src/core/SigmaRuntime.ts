import { actionsTable, agentLogsTable, and, cacheTable, db, eq, InferSelectModel } from "@squib/db"
import logger from "@squib/logger"
import { LinkedInClient } from "../platforms/linkedin/client"
import { PlatformClient } from "../platforms/PlatformClient"
import { RedditClient } from "../platforms/reddit/client"
import { TwitterClient } from "../platforms/twitter/client"
import { FullAgent, FullLinkedinAgent, FullRedditAgent, FullTwitterAgent } from "../types/agent"
import { getAgentProxyConfig } from "../utils/getAgentProxy"

interface AgentData {
  id: string
  name: string
  userId: string
  characterId: string
  client: "twitter" | "linkedin" | "reddit"
  isRunning: boolean
  lastActivity?: Date
  settings: Record<string, any>
  createdAt: Date
}

export class SigmaRuntime {
  private agentData: FullAgent
  private platformClient: PlatformClient | null = null
  private isRunning: boolean = false
  private agentManager?: any // Import would cause circular dependency

  constructor(agentData: FullAgent, agentManager?: any) {
    this.agentData = agentData
    this.agentManager = agentManager
  }

  async start(): Promise<void> {
    try {
      logger.info(`Starting agent ${this.agentData.id} (${this.agentData.name})`)

      // Load character data
      const character = this.agentData.character
      if (!character) {
        throw new Error(`Character ${this.agentData.characterId} not found`)
      }

      // Load and initialize platform client
      const platformClient = await this.initializePlatformClient(this.agentData)
      if (!platformClient) {
        throw new Error(`Failed to initialize ${this.agentData.client} platform client`)
      }

      this.platformClient = platformClient

      // Start the platform client
      await this.platformClient.start()

      this.isRunning = true

      await this.logInfo("agent_started", `Agent ${this.agentData.name} started successfully`)
      logger.info(`Agent ${this.agentData.id} started successfully`)
    } catch (error) {
      logger.error("Failed to start agent", {
        context: "SigmaRuntime.start",
        agentId: this.agentData.id,
        agentName: this.agentData.name,
        userId: this.agentData.userId,
        platform: this.agentData.client,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })
      await this.logError("start_failed", error instanceof Error ? error.message : "Unknown error")
      throw error
    }
  }

  async createPost(
    context: string,
    imageIds: string[],
    generateVariations: boolean = false,
    analyzeImages: boolean = false,
    actionId?: string,
    subreddit?: string,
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
  ) {
    try {
      const client = this.platformClient as TwitterClient | LinkedInClient | RedditClient

      let post
      if (client instanceof TwitterClient) {
        logger.info(
          `Creating Twitter post for agent ${this.agentData.id} with context: ${context}, imageIds: ${imageIds}, videoIds: ${videoIds}, generateVariations: ${generateVariations}, analyzeImages: ${analyzeImages}, generateAIImages: ${generateAIImages}, knowledgeGroundingEnabled: ${knowledgeGroundingEnabled}, knowledgeGroundingMode: ${knowledgeGroundingMode}, hasEphemeralContext: ${!!ephemeralContext}, hasUrlContext: ${!!urlContext}`,
        )
        post = await client.createPost(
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
      } else if (client instanceof LinkedInClient) {
        logger.info(
          `Creating LinkedIn post for agent ${this.agentData.id} with context: ${context}, imageIds: ${imageIds}, videoIds: ${videoIds}, generateVariations: ${generateVariations}, analyzeImages: ${analyzeImages}, actionId: ${actionId}, generateAIImages: ${generateAIImages}, knowledgeGroundingEnabled: ${knowledgeGroundingEnabled}, knowledgeGroundingMode: ${knowledgeGroundingMode}, hasEphemeralContext: ${!!ephemeralContext}, hasUrlContext: ${!!urlContext}`,
        )
        post = await client.manualCreatePost(
          context,
          imageIds,
          analyzeImages,
          generateVariations,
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
      } else if (client instanceof RedditClient) {
        logger.info(
          `Creating Reddit post for agent ${this.agentData.id} with context: ${context}, imageIds: ${imageIds}, analyzeImages: ${analyzeImages}, subreddit: ${subreddit}, hasEphemeralContext: ${!!ephemeralContext}, hasUrlContext: ${!!urlContext}`,
        )
        // Reddit doesn't support AI image generation, so we only pass the basic parameters
        post = await client.manualCreatePost(
          context,
          imageIds,
          analyzeImages,
          subreddit,
          ephemeralContext,
          urlContext,
        )
      } else {
        throw new Error(`Unsupported platform client: ${client}`)
      }

      return post
    } catch (error) {
      logger.error("Failed to create post", {
        context: "SigmaRuntime.createPost",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        platform: this.agentData.client,
        hasContext: !!context,
        imageCount: imageIds.length,
        generateVariations,
        analyzeImages,
        knowledgeGroundingEnabled,
        knowledgeGroundingMode,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })
      throw error
    }
  }

  async generateReplyVariations(actionId: string, existingContent: string) {
    try {
      const client = this.platformClient as TwitterClient | LinkedInClient

      if (client instanceof TwitterClient) {
        logger.info(
          `Generating Twitter reply variations for agent ${this.agentData.id}, action ${actionId}`,
        )
        const result = await client.generateReplyVariations(actionId, existingContent)
        return result
      } else if (client instanceof LinkedInClient) {
        logger.info(
          `Generating LinkedIn reply variations for agent ${this.agentData.id}, action ${actionId}`,
        )
        const result = await client.generateReplyVariations(actionId, existingContent)
        return result
      } else {
        throw new Error(`Reply variations are not supported for ${this.agentData.client} clients`)
      }
    } catch (error) {
      logger.error("Failed to generate reply variations", {
        context: "SigmaRuntime.generateReplyVariations",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        platform: this.agentData.client,
        actionId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })
      throw error
    }
  }

  async generateQuoteVariations(actionId: string, existingContent: string) {
    try {
      const client = this.platformClient as TwitterClient
      if (!(client instanceof TwitterClient)) {
        throw new Error("Quote variations are only supported for Twitter clients")
      }
      const result = await client.generateQuoteVariations(actionId, existingContent)
      return result
    } catch (error) {
      logger.error("Failed to generate quote variations", {
        context: "SigmaRuntime.generateQuoteVariations",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        actionId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })
      throw error
    }
  }

  async generateDMVariations(actionId: string, existingContent: string) {
    try {
      const client = this.platformClient as TwitterClient
      if (!(client instanceof TwitterClient)) {
        throw new Error("DM variations are only supported for Twitter clients")
      }
      const result = await client.generateDMVariations(actionId, existingContent)
      return result
    } catch (error) {
      logger.error("Failed to generate DM variations", {
        context: "SigmaRuntime.generateDMVariations",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        platform: this.agentData.client,
        actionId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })
      throw error
    }
  }

  async discoverDMTargets(listId: string) {
    try {
      const client = this.platformClient as TwitterClient
      if (!(client instanceof TwitterClient)) {
        throw new Error("DM target discovery is only supported for Twitter clients")
      }
      await client.discoverDMTargets(listId)
    } catch (error) {
      logger.error("Failed to discover DM targets", {
        context: "SigmaRuntime.discoverDMTargets",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        platform: this.agentData.client,
        listId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })
      throw error
    }
  }

  async approveAction(action: InferSelectModel<typeof actionsTable>) {
    try {
      const actionClient = action.client
      switch (actionClient) {
        case "twitter":
          const twitterClient = this.platformClient as TwitterClient
          await twitterClient.approveAction(action)
          break
        case "linkedin":
          const linkedinClient = this.platformClient as LinkedInClient
          await linkedinClient.approveAction(action)
          break
        case "reddit":
          const redditClient = this.platformClient as RedditClient
          await redditClient.approveAction(action)
          break
        default:
          throw new Error(`Unsupported action client: ${actionClient}`)
      }

      logger.info("Action approved successfully", {
        context: "SigmaRuntime.approveAction",
        actionId: action.id,
        actionType: action.type,
        actionClient: actionClient,
        agentId: this.agentData.id,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      logger.error("Failed to approve action", {
        context: "SigmaRuntime.approveAction",
        agentId: this.agentData.id,
        userId: this.agentData.userId,
        actionId: action.id,
        actionType: action.type,
        actionClient: action.client,
        actionStatus: action.status,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })
      throw error
    }
  }

  async stop(): Promise<void> {
    try {
      logger.info(`Stopping runtime ${this.agentData.id}`)

      if (this.platformClient) {
        await this.platformClient.stop()
      }

      this.isRunning = false

      await this.logInfo("agent_stopped", `Agent stopped successfully`)
      logger.info(`Agent ${this.agentData.id} stopped successfully`)
    } catch (error) {
      logger.error(`Error stopping agent ${this.agentData.id}:`, error)
      await this.logError("stop_failed", error instanceof Error ? error.message : "Unknown error")
      throw error
    }
  }

  isAgentRunning(): boolean {
    return this.isRunning && this.platformClient !== null
  }

  isHealthy(): boolean {
    try {
      // Check if the runtime is in a healthy state
      return this.isRunning && this.platformClient !== null && this.agentData !== null
    } catch (error) {
      logger.error(`Health check failed for agent ${this.agentData.id}:`, error)
      return false
    }
  }

  // Cache management
  async setCache<T>(key: string, value: T, expiresAt?: Date): Promise<void> {
    try {
      await db
        .insert(cacheTable)
        .values({
          agentId: this.agentData.id,
          key,
          value: value as any,
          expiresAt,
        })
        .onConflictDoUpdate({
          target: [cacheTable.agentId, cacheTable.key],
          set: {
            value: value as any,
            expiresAt,
            updatedAt: new Date(),
          },
        })
    } catch (error) {
      logger.error(`Failed to set cache for agent ${this.agentData.id}:`, error)
      throw error
    }
  }

  async getCache<T>(key: string): Promise<T | null> {
    try {
      const result = await db
        .select()
        .from(cacheTable)
        .where(and(eq(cacheTable.agentId, this.agentData.id), eq(cacheTable.key, key)))
        .limit(1)

      if (result.length === 0) {
        return null
      }

      const cache = result[0]

      // Check if expired
      if (cache.expiresAt && cache.expiresAt < new Date()) {
        await db
          .delete(cacheTable)
          .where(and(eq(cacheTable.agentId, this.agentData.id), eq(cacheTable.key, key)))
        return null
      }

      return cache.value as T
    } catch (error) {
      logger.error(`Failed to get cache for agent ${this.agentData.id}:`, error)
      return null
    }
  }

  // Platform methods
  getPlatformClient(): PlatformClient | null {
    return this.platformClient
  }

  getAgentData(): FullAgent {
    return this.agentData
  }

  private async initializePlatformClient(agentData: FullAgent): Promise<PlatformClient | null> {
    let client: PlatformClient | null = null

    if (!agentData.credentials || !agentData.credentials.data) {
      logger.error(`No credentials found for agent ${agentData.id}, skipping initialization`)
      throw new Error(`no_credentials`)
    }
    if (agentData.credentials.data.client !== agentData.client) {
      logger.error(
        `Invalid credentials for ${agentData.client} client, ${agentData.credentials.data.client || "undefined"} was provided, but this is a ${agentData.client} agent`,
      )
      throw new Error(`invalid_credentials_client_type`)
    }
    if (!agentData.settings || !agentData.settings.settings) {
      logger.error(`No settings found for agent ${agentData.id}, skipping initialization`)
      throw new Error(`no_settings`)
    }
    if (agentData.settings.settings.client !== agentData.client) {
      logger.error(
        `Invalid settings for ${agentData.client} client, ${agentData.settings.settings.client || "undefined"} was provided, but this is a ${agentData.client} agent`,
      )
      throw new Error(`invalid_settings_client_type`)
    }

    switch (agentData.client) {
      case "twitter":
        const proxyConfig = getAgentProxyConfig(agentData.user.metadata, {
          proxyCountry: agentData.proxyCountry,
          proxyState: agentData.proxyState,
          proxyCity: agentData.proxyCity,
          proxyZip: agentData.proxyZip,
          proxyLocationSelected: agentData.proxyLocationSelected,
        })
        const databaseScheduler = this.agentManager?.getDatabaseScheduler()
        const twitterClient = new TwitterClient(
          agentData as FullTwitterAgent,
          this,
          proxyConfig,
          databaseScheduler,
        )
        client = twitterClient
        break
      case "linkedin":
        const linkedinProxyConfig = getAgentProxyConfig(agentData.user.metadata, {
          proxyCountry: agentData.proxyCountry,
          proxyState: agentData.proxyState,
          proxyCity: agentData.proxyCity,
          proxyZip: agentData.proxyZip,
          proxyLocationSelected: agentData.proxyLocationSelected,
        })
        const linkedinClient = new LinkedInClient(
          agentData as FullLinkedinAgent,
          this,
          linkedinProxyConfig,
        )
        client = linkedinClient
        break
      case "reddit":
        const redditProxyConfig = getAgentProxyConfig(agentData.user.metadata, {
          proxyCountry: agentData.proxyCountry,
          proxyState: agentData.proxyState,
          proxyCity: agentData.proxyCity,
          proxyZip: agentData.proxyZip,
          proxyLocationSelected: agentData.proxyLocationSelected,
        })
        const redditDatabaseScheduler = this.agentManager?.getDatabaseScheduler()
        const redditClient = new RedditClient(
          agentData as FullRedditAgent,
          this,
          redditProxyConfig,
          redditDatabaseScheduler,
        )
        client = redditClient
        break
      default:
        throw new Error(`Unsupported client type: ${agentData.client}`)
    }

    logger.info(`Platform client ${agentData.client} initialized for agent ${agentData.id}`)

    return client
  }

  private async logInfo(message: string, data?: any): Promise<void> {
    await this.log("info", message, data)
  }

  private async logError(message: string, error?: string, data?: any): Promise<void> {
    await this.log("error", `${message}: ${error}`, data)
  }

  private async log(level: string, message: string, data?: any): Promise<void> {
    try {
      await db.insert(agentLogsTable).values({
        agentId: this.agentData.id,
        level,
        message,
        data: data ? data : undefined,
      })
    } catch (error) {
      logger.error(`Failed to log message for agent ${this.agentData.id}:`, error)
    }
  }

  /**
   * Process subreddit content for potential engagement
   * Called by RedditFetchClient when new content is fetched
   */
  async processSubredditContent(data: {
    subreddit: string
    subredditInfo: any
    posts: any[]
  }): Promise<void> {
    try {
      logger.info(`Processing subreddit content for ${data.subreddit}`, {
        agentId: this.agentData.id,
        postCount: data.posts.length,
        subscribers: data.subredditInfo.subscribers,
      })

      // Store subreddit data in cache for interaction client to use
      await this.setCache(
        `subreddit:${data.subreddit}:info`,
        data.subredditInfo,
        new Date(Date.now() + 1000 * 60 * 60), // Cache for 1 hour
      )

      await this.setCache(
        `subreddit:${data.subreddit}:posts`,
        data.posts,
        new Date(Date.now() + 1000 * 60 * 30), // Cache for 30 minutes
      )

      await this.logInfo(
        "subreddit_content_processed",
        `Processed ${data.posts.length} posts from r/${data.subreddit}`,
      )
    } catch (error) {
      logger.error(`Failed to process subreddit content for agent ${this.agentData.id}:`, error)
      await this.logError(
        "process_subreddit_failed",
        error instanceof Error ? error.message : "Unknown error",
      )
    }
  }
}
