import { v4 as uuidv4 } from "uuid"

import {
  memoriesTable,
  cacheTable,
  agentLogsTable,
  memoryTypeEnum,
  eq,
  desc,
  and,
  sql,
  db,
  InferSelectModel,
  actionsTable,
} from "@squib/db"
import { PlatformClient } from "../platforms/PlatformClient"
import { TwitterClient } from "../platforms/twitter/client"
import { LinkedInClient } from "../platforms/linkedin/client"
import { logger } from "../utils/logger"
import { FullAgent, FullLinkedinAgent, FullTwitterAgent } from "../types/agent"
import Together from "together-ai"
import { getAgentProxyConfig } from "../utils/getAgentProxy"

export interface Memory {
  id: string
  agentId: string
  type: (typeof memoryTypeEnum.enumValues)[number]
  content: {
    text: string
    metadata?: Record<string, any>
  }
  embedding?: number[]
  similarity?: number
  platformId?: string
  parentId?: string
  createdAt: Date
}

export interface Character {
  id: string
  name: string
  bio: string[]
  lore: string[]
  adjectives: string[]
  knowledge: string[]
  postExamples: string[]
  topics: string[]
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
  postLengthConstraints: {
    min: number
    max: number
  }
  replyLengthConstraints: {
    min: number
    max: number
  }
}

export interface AgentData {
  id: string
  name: string
  userId: string
  characterId: string
  client: "twitter" | "linkedin"
  isRunning: boolean
  lastActivity?: Date
  settings: Record<string, any>
  createdAt: Date
}

export interface SearchMemoryOptions {
  query?: string
  embedding?: number[]
  type?: (typeof memoryTypeEnum.enumValues)[number]
  count?: number
  threshold?: number
}

export class SigmaRuntime {
  private agentData: FullAgent
  private platformClient: PlatformClient | null = null
  private isRunning: boolean = false
  private memoryCache: Map<string, Memory> = new Map()
  private together: Together

  constructor(agentData: FullAgent) {
    this.agentData = agentData
    this.together = new Together({
      apiKey: process.env.TOGETHER_API_KEY!,
    })
  }

  async start(): Promise<void> {
    try {
      logger.info(
        `Starting agent ${this.agentData.id} (${this.agentData.name})`
      )

      // Load character data
      const character = this.agentData.character
      if (!character) {
        throw new Error(`Character ${this.agentData.characterId} not found`)
      }

      // Get proxy configuration for this agent
      const proxyConfig = getAgentProxyConfig(this.agentData)

      // Load and initialize platform client
      const platformClient = await this.initializePlatformClient(
        this.agentData,
        proxyConfig
      )
      if (!platformClient) {
        throw new Error(
          `Failed to initialize ${this.agentData.client} platform client`
        )
      }

      this.platformClient = platformClient

      // Start the platform client
      await this.platformClient.start()

      this.isRunning = true

      await this.logInfo(
        "agent_started",
        `Agent ${this.agentData.name} started successfully${proxyConfig.enabled ? ` with proxy (${proxyConfig.region})` : ""}`
      )
      logger.info(`Agent ${this.agentData.id} started successfully`)
    } catch (error) {
      logger.error(`Failed to start agent ${this.agentData.id}:`, error)
      await this.logError(
        "start_failed",
        error instanceof Error ? error.message : "Unknown error"
      )
      throw error
    }
  }

  async approveAction(action: InferSelectModel<typeof actionsTable>) {
    try {
      switch (action.data.client) {
        case "twitter":
          const twitterClient = this.platformClient as TwitterClient
          await twitterClient.approveAction(action)
          break
        case "linkedin":
          const linkedinClient = this.platformClient as LinkedInClient
          // TODO: Implement LinkedIn approval flow like how twitter is
          // await linkedinClient.approveAction(action)
          break
        default:
          throw new Error(`Unsupported action type: ${action.type}`)
      }
    } catch (error) {
      logger.error(`Failed to approve action ${action.id}:`, error)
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
      await this.logError(
        "stop_failed",
        error instanceof Error ? error.message : "Unknown error"
      )
      throw error
    }
  }

  isAgentRunning(): boolean {
    return this.isRunning && this.platformClient !== null
  }

  isHealthy(): boolean {
    try {
      // Check if the runtime is in a healthy state
      return (
        this.isRunning &&
        this.platformClient !== null &&
        this.agentData !== null
      )
    } catch (error) {
      logger.error(`Health check failed for agent ${this.agentData.id}:`, error)
      return false
    }
  }

  // Memory management methods
  async addMemory(
    type: (typeof memoryTypeEnum.enumValues)[number],
    content: { text: string; metadata?: Record<string, any> },
    platformId?: string,
    parentId?: string
  ): Promise<string> {
    try {
      const memoryId = uuidv4()

      // Generate embedding for the content
      const embedding = await this.generateEmbedding(content.text)

      const memory: Memory = {
        id: memoryId,
        agentId: this.agentData.id,
        type,
        content,
        embedding,
        platformId,
        parentId,
        createdAt: new Date(),
      }

      // Store in database
      await db.insert(memoriesTable).values({
        id: memoryId,
        agentId: this.agentData.id,
        type,
        content: content as any,
        embedding: embedding,
        platformId,
        parentId,
      })

      // Cache the memory
      this.memoryCache.set(memoryId, memory)

      logger.debug(`Added memory ${memoryId} for agent ${this.agentData.id}`)
      return memoryId
    } catch (error) {
      logger.error(
        `Failed to add memory for agent ${this.agentData.id}:`,
        error
      )
      throw error
    }
  }

  async searchMemories(options: SearchMemoryOptions): Promise<Memory[]> {
    try {
      const { query, embedding, type, count = 20, threshold = 0.7 } = options

      let queryEmbedding = embedding
      if (query && !embedding) {
        queryEmbedding = await this.generateEmbedding(query)
      }

      if (!queryEmbedding) {
        throw new Error("Either query or embedding must be provided")
      }

      // Build the SQL query for vector similarity search
      let dbQuery = db
        .select({
          id: memoriesTable.id,
          agentId: memoriesTable.agentId,
          type: memoriesTable.type,
          content: memoriesTable.content,
          embedding: memoriesTable.embedding,
          platformId: memoriesTable.platformId,
          parentId: memoriesTable.parentId,
          createdAt: memoriesTable.createdAt,
          similarity:
            sql<number>`1 - (${memoriesTable.embedding} <=> ${queryEmbedding})`.as(
              "similarity"
            ),
        })
        .from(memoriesTable)
        .where(
          and(
            eq(memoriesTable.agentId, this.agentData.id),
            type ? eq(memoriesTable.type, type) : undefined,
            sql`1 - (${memoriesTable.embedding} <=> ${queryEmbedding}) > ${threshold}`
          )
        )
        .orderBy(
          sql`1 - (${memoriesTable.embedding} <=> ${queryEmbedding}) DESC`
        )
        .limit(count)

      const results = await dbQuery

      const memories: Memory[] = results.map((row) => ({
        id: row.id,
        agentId: row.agentId,
        type: row.type,
        content: row.content as {
          text: string
          metadata?: Record<string, any>
        },
        embedding: row.embedding as number[],
        similarity: row.similarity,
        platformId: row.platformId || undefined,
        parentId: row.parentId || undefined,
        createdAt: row.createdAt,
      }))

      logger.debug(
        `Found ${memories.length} memories for agent ${this.agentData.id}`
      )
      return memories
    } catch (error) {
      logger.error(
        `Failed to search memories for agent ${this.agentData.id}:`,
        error
      )
      throw error
    }
  }

  async getRecentMemories(
    type?: (typeof memoryTypeEnum.enumValues)[number],
    count: number = 10
  ): Promise<Memory[]> {
    try {
      const results = await db
        .select()
        .from(memoriesTable)
        .where(
          and(
            eq(memoriesTable.agentId, this.agentData.id),
            type ? eq(memoriesTable.type, type) : undefined
          )
        )
        .orderBy(desc(memoriesTable.createdAt))
        .limit(count)

      const memories: Memory[] = results.map((row) => ({
        id: row.id,
        agentId: row.agentId,
        type: row.type,
        content: row.content as {
          text: string
          metadata?: Record<string, any>
        },
        embedding: row.embedding as number[],
        platformId: row.platformId || undefined,
        parentId: row.parentId || undefined,
        createdAt: row.createdAt,
      }))

      return memories
    } catch (error) {
      logger.error(
        `Failed to get recent memories for agent ${this.agentData.id}:`,
        error
      )
      throw error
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
        .where(
          and(
            eq(cacheTable.agentId, this.agentData.id),
            eq(cacheTable.key, key)
          )
        )
        .limit(1)

      if (result.length === 0) {
        return null
      }

      const cache = result[0]

      // Check if expired
      if (cache.expiresAt && cache.expiresAt < new Date()) {
        await db
          .delete(cacheTable)
          .where(
            and(
              eq(cacheTable.agentId, this.agentData.id),
              eq(cacheTable.key, key)
            )
          )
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

  private async initializePlatformClient(
    agentData: FullAgent,
    proxyConfig?: any
  ): Promise<PlatformClient | null> {
    let client: PlatformClient | null = null

    if (!agentData.credentials || !agentData.credentials.data) {
      logger.error(
        `No credentials found for agent ${agentData.id}, skipping initialization`
      )
      throw new Error(`no_credentials`)
    }
    if (agentData.credentials.data.client !== agentData.client) {
      logger.error(
        `Invalid credentials for ${agentData.client} client, ${agentData.credentials.data.client || "undefined"} was provided, but this is a ${agentData.client} agent`
      )
      throw new Error(`invalid_credentials_client_type`)
    }
    if (!agentData.settings || !agentData.settings.settings) {
      logger.error(
        `No settings found for agent ${agentData.id}, skipping initialization`
      )
      throw new Error(`no_settings`)
    }
    if (agentData.settings.settings.client !== agentData.client) {
      logger.error(
        `Invalid settings for ${agentData.client} client, ${agentData.settings.settings.client || "undefined"} was provided, but this is a ${agentData.client} agent`
      )
      throw new Error(`invalid_settings_client_type`)
    }

    switch (agentData.client) {
      case "twitter":
        const twitterClient = new TwitterClient(
          agentData as FullTwitterAgent,
          this,
          proxyConfig
        )
        client = twitterClient
        break
      case "linkedin":
        const linkedinClient = new LinkedInClient(
          agentData as FullLinkedinAgent
        )
        client = linkedinClient
        break
      default:
        throw new Error(`Unsupported client type: ${agentData.client}`)
    }

    logger.info(
      `Platform client ${agentData.client} initialized for agent ${agentData.id}${proxyConfig?.enabled ? ` with proxy (${proxyConfig.region})` : ""}`
    )

    return client
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await this.together.embeddings.create({
        model: "intfloat/multilingual-e5-large-instruct",
        input: text,
      })
      return response.data[0].embedding
    } catch (error) {
      logger.error(`Failed to generate embedding:`, error)
      throw error
    }
  }

  private async logInfo(message: string, data?: any): Promise<void> {
    await this.log("info", message, data)
  }

  private async logError(
    message: string,
    error?: string,
    data?: any
  ): Promise<void> {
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
      logger.error(
        `Failed to log message for agent ${this.agentData.id}:`,
        error
      )
    }
  }
}
