import {
  db,
  eq,
  and,
  or,
  desc,
  asc,
  gte,
  lte,
  inArray,
  sql,
  cosineDistance,
  memoriesTable,
} from "@squib/db"
import { logger } from "../utils/logger"
import { EmbeddingService } from "./embedding"
import {
  Memory,
  MemorySearchOptions,
  MemoryCreateOptions,
  MemoryUpdateOptions,
  TemporalDecayConfig,
  PlatformMemoryContext,
  MemoryRetrievalResult,
  MemoryInsight,
} from "./types"

export class MemoryAdapter {
  private embeddingService: EmbeddingService
  private decayConfig: TemporalDecayConfig

  constructor(
    embeddingService?: EmbeddingService,
    decayConfig?: Partial<TemporalDecayConfig>
  ) {
    this.embeddingService = embeddingService || new EmbeddingService()
    this.decayConfig = {
      halfLife: 30, // 30 days
      minImportance: 0.1,
      accessBoost: 0.1,
      maxAccessBoost: 2.0,
      feedbackMultiplier: 0.5,
      ...decayConfig,
    }
  }

  /**
   * Create a new memory with optional embedding generation
   */
  async createMemory(options: MemoryCreateOptions): Promise<string> {
    const memoryId = crypto.randomUUID()

    try {
      let embedding: number[] | null = null

      // Generate embedding if requested
      if (options.generateEmbedding !== false) {
        try {
          const embeddingResponse =
            await this.embeddingService.generateMemoryEmbedding(
              options.content.text,
              {
                type: options.type,
                platform: this.getPlatformFromContext(options.context) as
                  | "twitter"
                  | "linkedin"
                  | "discord"
                  | "slack"
                  | undefined,
                userContext: options.context?.metadata?.userContext,
              }
            )
          embedding = embeddingResponse.embedding
        } catch (error) {
          logger.warn(
            "Failed to generate embedding for memory, storing without embedding:",
            error
          )
        }
      }

      // Calculate initial importance score
      const importance = this.calculateInitialImportance(options)

      // Prepare memory data for insertion
      const memoryData = {
        id: memoryId,
        agentId: options.agentId,
        type: options.type,
        content: options.content,
        // embedding: embedding
        //   ? sql`ARRAY[${embedding.join(",")}]::vector(1024)`
        //   : null,
        embedding: embedding || null,
        platformId: options.platformId,
        parentId: options.parentId,
        contextId: options.context?.id,
        contextType: options.context?.type,
        userId: options.userId,
        importance,
        accessCount: 0,
        metadata: options.metadata || {},
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      await db.insert(memoriesTable).values(memoryData)

      logger.debug("Memory created successfully:", {
        memoryId,
        agentId: options.agentId,
        type: options.type,
        hasEmbedding: !!embedding,
        importance,
      })

      return memoryId
    } catch (error) {
      logger.error("Failed to create memory:", error)
      throw error
    }
  }

  /**
   * Search memories with semantic similarity and filtering
   */
  async searchMemories(
    options: MemorySearchOptions
  ): Promise<MemoryRetrievalResult> {
    const startTime = Date.now()

    try {
      let queryEmbedding: number[] | null = null

      // Generate query embedding if query text is provided
      if (options.query && !options.embedding) {
        try {
          const embeddingResponse =
            await this.embeddingService.generateMemoryEmbedding(options.query, {
              type: options.type,
            })
          queryEmbedding = embeddingResponse.embedding
        } catch (error) {
          logger.warn(
            "Failed to generate query embedding, falling back to text search:",
            error
          )
        }
      } else if (options.embedding) {
        queryEmbedding = options.embedding
      }

      // Build the SQL query
      const conditions = [eq(memoriesTable.agentId, options.agentId)]

      // Add filters
      if (options.type) conditions.push(eq(memoriesTable.type, options.type))
      if (options.contextId)
        conditions.push(eq(memoriesTable.contextId, options.contextId))
      if (options.contextType)
        conditions.push(eq(memoriesTable.contextType, options.contextType))
      if (options.userId)
        conditions.push(eq(memoriesTable.userId, options.userId))
      if (options.createdAfter)
        conditions.push(gte(memoriesTable.createdAt, options.createdAfter))
      if (options.createdBefore)
        conditions.push(lte(memoriesTable.createdAt, options.createdBefore))
      if (options.lastAccessedAfter)
        conditions.push(
          gte(memoriesTable.lastAccessed, options.lastAccessedAfter)
        )
      if (options.minImportance)
        conditions.push(gte(memoriesTable.importance, options.minImportance))
      if (options.maxImportance)
        conditions.push(lte(memoriesTable.importance, options.maxImportance))

      // Handle feedback filters
      if (options.feedbackType) {
        conditions.push(
          sql`${memoriesTable.feedback}->>'type' = ${options.feedbackType}`
        )
      }
      if (options.minFeedbackScore !== undefined) {
        conditions.push(
          sql`(${memoriesTable.feedback}->>'score')::float >= ${options.minFeedbackScore}`
        )
      }

      // Determine ordering first
      let orderClause
      switch (options.orderBy) {
        case "relevance":
          if (queryEmbedding) {
            orderClause = desc(
              sql`1 - (${cosineDistance(memoriesTable.embedding, queryEmbedding)})`
            )
          } else {
            orderClause = desc(memoriesTable.importance)
          }
          break
        case "recency":
          orderClause = desc(memoriesTable.createdAt)
          break
        case "importance":
          orderClause = desc(memoriesTable.importance)
          break
        case "access_count":
          orderClause = desc(memoriesTable.accessCount)
          break
        default:
          if (queryEmbedding) {
            orderClause = desc(
              sql`1 - (${cosineDistance(memoriesTable.embedding, queryEmbedding)})`
            )
          } else {
            orderClause = desc(memoriesTable.createdAt)
          }
      }

      // Execute simple query without complex conditionals
      const query = db
        .select({
          id: memoriesTable.id,
          agentId: memoriesTable.agentId,
          type: memoriesTable.type,
          content: memoriesTable.content,
          embedding: options.includeEmbeddings
            ? memoriesTable.embedding
            : sql`NULL`,
          platformId: memoriesTable.platformId,
          parentId: memoriesTable.parentId,
          contextId: memoriesTable.contextId,
          contextType: memoriesTable.contextType,
          userId: memoriesTable.userId,
          importance: memoriesTable.importance,
          feedback: memoriesTable.feedback,
          accessCount: memoriesTable.accessCount,
          lastAccessed: memoriesTable.lastAccessed,
          metadata: memoriesTable.metadata,
          createdAt: memoriesTable.createdAt,
          updatedAt: memoriesTable.updatedAt,
          similarity: queryEmbedding
            ? sql<number>`1 - (${cosineDistance(memoriesTable.embedding, queryEmbedding)})`
            : sql<number>`NULL`,
        })
        .from(memoriesTable)
        .where(and(...conditions))
        .orderBy(orderClause)
        .limit(options.limit || 50)
        .offset(options.offset || 0)

      const results = await query

      // Convert to Memory objects and apply temporal decay
      const memories: Memory[] = results.map((row) => {
        const memory = this.rowToMemory(row)

        // Apply temporal decay to importance
        memory.importance = this.applyTemporalDecay(memory)

        return memory
      })

      // Update access counts for retrieved memories
      if (memories.length > 0) {
        await this.updateAccessCounts(memories.map((m) => m.id))
      }

      const queryTime = Date.now() - startTime

      return {
        memories,
        totalCount: memories.length, // Note: This is just the returned count, not total matching
        hasMore: memories.length === (options.limit || 50),
        searchMetadata: {
          queryTime,
          similarityScores: memories.map((m) => m.similarity || 0),
        },
      }
    } catch (error) {
      logger.error("Failed to search memories:", error)
      throw error
    }
  }

  /**
   * Get a specific memory by ID
   */
  async getMemory(memoryId: string, agentId: string): Promise<Memory | null> {
    try {
      const results = await db
        .select()
        .from(memoriesTable)
        .where(
          and(
            eq(memoriesTable.id, memoryId),
            eq(memoriesTable.agentId, agentId)
          )
        )
        .limit(1)

      if (results.length === 0) {
        return null
      }

      const memory = this.rowToMemory(results[0])

      // Apply temporal decay
      memory.importance = this.applyTemporalDecay(memory)

      // Update access count
      await this.updateAccessCounts([memoryId])

      return memory
    } catch (error) {
      logger.error("Failed to get memory:", error)
      return null
    }
  }

  /**
   * Update an existing memory
   */
  async updateMemory(
    memoryId: string,
    agentId: string,
    updates: MemoryUpdateOptions
  ): Promise<boolean> {
    try {
      const updateData: any = {
        updatedAt: new Date(),
      }

      if (updates.content) {
        updateData.content = updates.content

        // Regenerate embedding if content changed
        try {
          const embeddingResponse =
            await this.embeddingService.generateMemoryEmbedding(
              updates.content.text
            )
          // updateData.embedding = sql`ARRAY[${embeddingResponse.embedding.join(",")}]::vector(1024)`
          updateData.embedding = embeddingResponse.embedding
        } catch (error) {
          logger.warn(
            "Failed to regenerate embedding for updated memory:",
            error
          )
        }
      }

      if (updates.importance !== undefined)
        updateData.importance = updates.importance
      if (updates.feedback) updateData.feedback = updates.feedback
      if (updates.metadata) updateData.metadata = updates.metadata
      if (updates.contextId) updateData.contextId = updates.contextId
      if (updates.contextType) updateData.contextType = updates.contextType

      const result = await db
        .update(memoriesTable)
        .set(updateData)
        .where(
          and(
            eq(memoriesTable.id, memoryId),
            eq(memoriesTable.agentId, agentId)
          )
        )

      logger.debug("Memory updated successfully:", { memoryId, agentId })
      return true
    } catch (error) {
      logger.error("Failed to update memory:", error)
      return false
    }
  }

  /**
   * Delete a memory
   */
  async deleteMemory(memoryId: string, agentId: string): Promise<boolean> {
    try {
      await db
        .delete(memoriesTable)
        .where(
          and(
            eq(memoriesTable.id, memoryId),
            eq(memoriesTable.agentId, agentId)
          )
        )

      logger.debug("Memory deleted successfully:", { memoryId, agentId })
      return true
    } catch (error) {
      logger.error("Failed to delete memory:", error)
      return false
    }
  }

  /**
   * Get memory insights and analytics
   */
  async getMemoryInsights(
    agentId: string,
    timeframe?: { start: Date; end: Date }
  ): Promise<MemoryInsight> {
    try {
      const conditions = [eq(memoriesTable.agentId, agentId)]

      if (timeframe) {
        conditions.push(gte(memoriesTable.createdAt, timeframe.start))
        conditions.push(lte(memoriesTable.createdAt, timeframe.end))
      }

      // Get basic metrics
      const basicMetrics = await db
        .select({
          totalMemories: sql<number>`COUNT(*)`,
          avgImportance: sql<number>`AVG(${memoriesTable.importance})`,
          avgAccessCount: sql<number>`AVG(${memoriesTable.accessCount})`,
        })
        .from(memoriesTable)
        .where(and(...conditions))

      // Get feedback metrics
      const feedbackMetrics = await db
        .select({
          avgFeedbackScore: sql<number>`AVG((${memoriesTable.feedback}->>'score')::float)`,
        })
        .from(memoriesTable)
        .where(and(...conditions, sql`${memoriesTable.feedback} IS NOT NULL`))

      // Get common patterns (this would be more sophisticated in a real implementation)
      const topUsers = await db
        .select({
          userId: memoriesTable.userId,
          count: sql<number>`COUNT(*)`,
        })
        .from(memoriesTable)
        .where(and(...conditions, sql`${memoriesTable.userId} IS NOT NULL`))
        .groupBy(memoriesTable.userId)
        .orderBy(desc(sql`COUNT(*)`))
        .limit(10)

      const result = basicMetrics[0]
      const feedback = feedbackMetrics[0]

      return {
        patterns: {
          commonUsers: topUsers
            .map((u) => u.userId)
            .filter((id): id is string => Boolean(id)),
          averageEngagement: result?.avgAccessCount || 0,
        },
        metrics: {
          totalMemories: result?.totalMemories || 0,
          avgImportance: result?.avgImportance || 0,
          feedbackScore: feedback?.avgFeedbackScore || 0,
          recentActivity: result?.avgAccessCount || 0,
        },
      }
    } catch (error) {
      logger.error("Failed to get memory insights:", error)
      throw error
    }
  }

  private calculateInitialImportance(options: MemoryCreateOptions): number {
    let importance = options.importance || 1.0

    // Boost importance based on content type
    switch (options.type) {
      case "interaction":
        importance *= 1.2 // Interactions are often important for social context
        break
      case "knowledge":
        importance *= 1.1 // Knowledge is valuable for content generation
        break
      case "system":
        importance *= 0.8 // System messages are less important for content
        break
    }

    // Boost importance based on platform context
    const platform = this.getPlatformFromContext(options.context)
    if (platform === "twitter" || platform === "linkedin") {
      importance *= 1.1 // Social platforms get slight boost
    }

    return Math.max(0.1, Math.min(5.0, importance)) // Clamp between 0.1 and 5.0
  }

  private applyTemporalDecay(memory: Memory): number {
    const now = new Date()
    const ageInDays =
      (now.getTime() - memory.createdAt.getTime()) / (1000 * 60 * 60 * 24)

    // Calculate temporal decay using exponential decay
    const decayFactor = Math.exp(
      (-Math.log(2) * ageInDays) / this.decayConfig.halfLife
    )
    let adjustedImportance = memory.importance * decayFactor

    // Apply access boost
    const accessBoost = Math.min(
      memory.accessCount * this.decayConfig.accessBoost,
      this.decayConfig.maxAccessBoost
    )
    adjustedImportance += accessBoost

    // Apply feedback adjustment
    if (memory.feedback?.score) {
      const feedbackAdjustment =
        memory.feedback.score * this.decayConfig.feedbackMultiplier
      adjustedImportance += feedbackAdjustment
    }

    return Math.max(this.decayConfig.minImportance, adjustedImportance)
  }

  private async updateAccessCounts(memoryIds: string[]): Promise<void> {
    if (memoryIds.length === 0) return

    try {
      await db
        .update(memoriesTable)
        .set({
          accessCount: sql`${memoriesTable.accessCount} + 1`,
          lastAccessed: new Date(),
        })
        .where(inArray(memoriesTable.id, memoryIds))
    } catch (error) {
      logger.warn("Failed to update access counts:", error)
    }
  }

  private rowToMemory(row: any): Memory {
    return {
      id: row.id,
      agentId: row.agentId,
      type: row.type,
      content: row.content,
      embedding: row.embedding,
      similarity: row.similarity,
      platformId: row.platformId,
      parentId: row.parentId,
      contextId: row.contextId,
      contextType: row.contextType,
      userId: row.userId,
      importance: row.importance,
      feedback: row.feedback,
      accessCount: row.accessCount,
      lastAccessed: row.lastAccessed,
      metadata: row.metadata,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }

  private getPlatformFromContext(context?: any): string | undefined {
    return context?.metadata?.platform || context?.platform
  }
}
