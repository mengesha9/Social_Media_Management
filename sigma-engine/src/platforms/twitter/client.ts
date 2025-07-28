import { PlatformClient } from "../PlatformClient"
import logger from "@squib/logger"
import {
  actionsTable,
  db,
  eq,
  InferSelectModel,
  TwitterActionData,
  TwitterAgentSettings,
  TwitterCredentials,
  TwitterPostContent,
} from "@squib/db"
import { FullTwitterAgent } from "../../types/agent"
import { TwitterPostClient } from "./post"
import { TwitterAuthClient } from "./auth"
import { TwitterFetchClient } from "./fetch"
import { TwitterInteractionClient } from "./interaction"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import {
  RequestInfo as UndiciRequestInfo,
  RequestInit as UndiciRequestInit,
  Response as UndiciResponse,
} from "undici"

interface LoginAttemptInfo {
  count: number
  lastAttempt: Date
  errors: string[]
}

export class TwitterClient extends PlatformClient {
  private rateLimitWindow: Map<string, number> = new Map()
  private loginAttempts: Map<string, LoginAttemptInfo> = new Map()
  private credentials: TwitterCredentials
  private settings: TwitterAgentSettings
  private agentData: FullTwitterAgent
  private authClient: TwitterAuthClient
  private postClient: TwitterPostClient
  private fetchClient: TwitterFetchClient
  private interactionClient: TwitterInteractionClient
  private proxyConfig: AgentProxyConfig

  constructor(agentData: FullTwitterAgent, runtime?: any, proxyConfig?: AgentProxyConfig) {
    super()
    this.agentData = agentData
    this.credentials = agentData.credentials.data
    this.settings = agentData.settings.settings
    this.proxyConfig = proxyConfig || { enabled: false }

    this.authClient = new TwitterAuthClient(this.credentials, agentData.credentials.id, runtime, this.proxyConfig)
    this.postClient = new TwitterPostClient(agentData, runtime)
    this.fetchClient = new TwitterFetchClient(agentData, runtime, this.proxyConfig)
    this.interactionClient = new TwitterInteractionClient(
      agentData,
      runtime,
      this.fetchClient,
      this.proxyConfig,
    )
  }

  async authenticate(): Promise<boolean> {
    try {
      logger.info("Authenticating Twitter client...")

      const result = await this.authClient.authenticate()
      if (result.success) {
        this.isAuthenticated = true
        logger.info("Successfully authenticated Twitter client")
        return true
      } else {
        logger.error(`Authentication failed: ${result.error}`)
        throw new Error(result.error)
      }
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

      return await this.authClient.isValid()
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

    await this.postClient.initialize()
    if (this.settings.postBehavior !== "disabled") {
      this.postClient.start()
    } else {
      logger.info("Post behavior is disabled, skipping post client")
    }

    await this.fetchClient.initialize()
    await this.interactionClient.initialize()
    if (this.settings.timelines && this.settings.timelines.some((t) => t.enabled)) {
      await this.fetchClient.start()
      await this.interactionClient.start()
    } else {
      logger.info("No timelines configured, skipping fetch and interaction clients")
    }

    logger.info("Twitter client started successfully")
  }

  async stop(): Promise<void> {
    // Stop all clients
    this.postClient.stop()
    await this.fetchClient.stop()
    await this.interactionClient.stop()

    this.isAuthenticated = false
    this.rateLimitWindow.clear()
    this.loginAttempts.clear()

    logger.info("Twitter client stopped")
  }

  private ensureAuthenticated(): void {
    if (!this.isAuthenticated) {
      this.stop()
      logger.error(`Twitter client is not authenticated, shutting down agent:${this.agentData.id}`)
    }
  }

  /**
   * Get authenticated fetch function for making API calls
   */
  async getAuthenticatedFetch(): Promise<
    (input: UndiciRequestInfo, init?: UndiciRequestInit) => Promise<UndiciResponse>
  > {
    return await this.authClient.getAuthenticatedFetch()
  }

  /**
   * Get authentication capabilities for custom requests (like media upload)
   */
  async getAuthCapabilities() {
    return {
      installAuthHeaders: this.authClient.installAuthHeaders.bind(this.authClient),
      createProxiedFetch: this.authClient.createProxiedFetch.bind(this.authClient),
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
      actionData.data.posted = await this.postClient.sendPost(
        actionData.data.content as TwitterPostContent,
      )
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
    if (!this.postClient) {
      logger.error("Post client not initialized")
      throw new Error("Post client not initialized")
    }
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
