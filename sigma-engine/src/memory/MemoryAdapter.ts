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
import logger from "@squib/logger"
import { EmbeddingService } from "./embedding"
import {
  Memory,
  MemorySearchOptions,
  MemoryCreateOptions,
  MemoryUpdateOptions,
  MemoryRetrievalResult,
  FeedbackPattern,
} from "./types"

export class MemoryAdapter {
  private embeddingService: EmbeddingService

  constructor(embeddingService?: EmbeddingService) {
    this.embeddingService = embeddingService || new EmbeddingService()
  }

  /**
   * Create a new memory with rich semantic embedding
   */
  async createMemory(options: MemoryCreateOptions): Promise<string> {
    const memoryId = crypto.randomUUID()

    try {
      let embedding: number[] | null = null

      // Generate embedding with rich context
      if (options.generateEmbedding !== false) {
        try {
          const embeddingText = this.buildRichEmbeddingText(options)
          const embeddingResponse = await this.embeddingService.generateEmbedding({
            text: embeddingText,
            instruction: `Represent this ${options.action} action on ${options.platform} for semantic search`,
          })
          embedding = embeddingResponse.embedding
        } catch (error) {
          logger.warn("Failed to generate embedding for memory, storing without embedding:", {
            error: error instanceof Error ? error.message : error,
            contentPreview: options.content.substring(0, 200),
            contentLength: options.content.length,
            platform: options.platform,
            action: options.action,
            tags: options.tags
          })
        }
      }

      // Extract tags from context
      const tags = this.extractTags(options)

      // Prepare memory data for insertion
      const memoryData = {
        id: memoryId,
        agentId: options.agentId,
        action: options.action,
        content: options.content,
        platform: options.platform,
        embedding: embedding || null,
        status: options.status || "pending",
        platformId: options.platformId,
        targetUserId: options.targetUserId,
        tags: tags,
        createdAt: new Date(),
      }

      await db.insert(memoriesTable).values(memoryData)

      logger.debug(`Memory created successfully: {
  memoryId: '${memoryId}',
  agentId: '${options.agentId}',
  action: '${options.action}',
  platform: '${options.platform}',
  status: '${memoryData.status}',
  hasEmbedding: ${!!embedding},
  tagCount: ${tags.length}
}`)

      return memoryId
    } catch (error) {
      logger.error("Failed to create memory:", error)
      throw error
    }
  }

  /**
   * Search memories with semantic similarity and filtering
   */
  async searchMemories(options: MemorySearchOptions): Promise<MemoryRetrievalResult> {
    const startTime = Date.now()

    try {
      let queryEmbedding: number[] | null = null

      // Generate query embedding if query text is provided
      if (options.query && !options.embedding) {
        try {
          logger.debug("Generating embedding for query: " + options.query)
          const embeddingResponse = await this.embeddingService.generateEmbedding({
            text: options.query,
            instruction: `Represent this ${options.action} action on ${options.platform} for semantic search`,
          })
          queryEmbedding = embeddingResponse.embedding
        } catch (error) {
          logger.warn("Failed to generate query embedding, falling back to text search:", {
            error: error instanceof Error ? error.message : String(error),
            query: options.query?.substring(0, 100)
          })
        }
      } else if (options.embedding) {
        queryEmbedding = options.embedding
      }

      // Build the SQL query
      const conditions = [eq(memoriesTable.agentId, options.agentId)]

      // Add filters
      if (options.action) conditions.push(eq(memoriesTable.action, options.action))
      if (options.platform) conditions.push(eq(memoriesTable.platform, options.platform))
      if (options.status) conditions.push(eq(memoriesTable.status, options.status))
      if (options.targetUserId)
        conditions.push(eq(memoriesTable.targetUserId, options.targetUserId))
      if (options.createdAfter) conditions.push(gte(memoriesTable.createdAt, options.createdAfter))
      if (options.createdBefore)
        conditions.push(lte(memoriesTable.createdAt, options.createdBefore))
      if (options.executedAfter)
        conditions.push(gte(memoriesTable.executedAt, options.executedAfter))
      if (options.executedBefore)
        conditions.push(lte(memoriesTable.executedAt, options.executedBefore))
      if (options.platformId) conditions.push(eq(memoriesTable.platformId, options.platformId))

      // Handle feedback filters
      if (options.minFeedbackScore !== undefined) {
        conditions.push(
          sql`(${memoriesTable.feedback}->>'score')::float >= ${options.minFeedbackScore}`,
        )
      }
      if (options.maxFeedbackScore !== undefined) {
        conditions.push(
          sql`(${memoriesTable.feedback}->>'score')::float <= ${options.maxFeedbackScore}`,
        )
      }

      // Handle tag filters
      if (options.tags && options.tags.length > 0) {
        conditions.push(
          sql`${memoriesTable.tags} ?| ARRAY[${options.tags.map((t) => `'${t}'`).join(",")}]`,
        )
      }

      // Determine ordering first
      let orderClause
      switch (options.orderBy) {
        case "relevance":
          if (queryEmbedding) {
            orderClause = desc(
              sql`1 - (${cosineDistance(memoriesTable.embedding, queryEmbedding)})`,
            )
          } else {
            orderClause = desc(memoriesTable.createdAt)
          }
          break
        case "recency":
          orderClause = desc(memoriesTable.createdAt)
          break
        case "feedback":
          orderClause = desc(sql`(${memoriesTable.feedback}->>'score')::float`)
          break
        default:
          if (queryEmbedding) {
            orderClause = desc(
              sql`1 - (${cosineDistance(memoriesTable.embedding, queryEmbedding)})`,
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
          action: memoriesTable.action,
          content: memoriesTable.content,
          platform: memoriesTable.platform,
          embedding: options.includeEmbeddings ? memoriesTable.embedding : sql`NULL`,
          status: memoriesTable.status,
          feedback: memoriesTable.feedback,
          platformId: memoriesTable.platformId,
          targetUserId: memoriesTable.targetUserId,
          tags: memoriesTable.tags,
          createdAt: memoriesTable.createdAt,
          executedAt: memoriesTable.executedAt,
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

      logger.debug(
        `Memory search query executed: found ${results.length} results with conditions: ${JSON.stringify(
          {
            agentId: options.agentId,
            action: options.action,
            platform: options.platform,
            status: options.status,
            tags: options.tags,
            limit: options.limit || 50,
          },
        )}`,
      )

      // Convert to Memory objects and apply temporal decay
      const memories: Memory[] = results.map((row) => {
        const memory = this.rowToMemory(row)

        return memory
      })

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
        .where(and(eq(memoriesTable.id, memoryId), eq(memoriesTable.agentId, agentId)))
        .limit(1)

      if (results.length === 0) {
        return null
      }

      const memory = this.rowToMemory(results[0])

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
    updates: MemoryUpdateOptions,
  ): Promise<boolean> {
    try {
      const updateData: any = {
        updatedAt: new Date(),
      }

      if (updates.feedback) updateData.feedback = updates.feedback
      if (updates.status) updateData.status = updates.status
      if (updates.executedAt) updateData.executedAt = updates.executedAt
      if (updates.tags) updateData.tags = updates.tags

      await db
        .update(memoriesTable)
        .set(updateData)
        .where(and(eq(memoriesTable.id, memoryId), eq(memoriesTable.agentId, agentId)))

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
        .where(and(eq(memoriesTable.id, memoryId), eq(memoriesTable.agentId, agentId)))

      logger.debug("Memory deleted successfully:", { memoryId, agentId })
      return true
    } catch (error) {
      logger.error("Failed to delete memory:", error)
      return false
    }
  }

  private rowToMemory(row: any): Memory {
    return {
      id: row.id,
      agentId: row.agentId,
      action: row.action,
      platform: row.platform,
      status: row.status,
      content: row.content,
      embedding: row.embedding,
      similarity: row.similarity,
      platformId: row.platformId,
      targetUserId: row.targetUserId,
      tags: row.tags,
      feedback: row.feedback,
      createdAt: row.createdAt,
      executedAt: row.executedAt,
    }
  }

  /**
   * Build rich embedding text that includes all context
   */
  private buildRichEmbeddingText(options: MemoryCreateOptions): string {
    const parts: string[] = []

    // Core information
    parts.push(`Action: ${options.action}`)
    parts.push(`Platform: ${options.platform}`)
    parts.push(`Content: ${options.content}`)

    // Add context if available
    if (options.context) {
      if (options.context.topic) parts.push(`Topic: ${options.context.topic}`)
      if (options.context.adjective) parts.push(`Style: ${options.context.adjective}`)
      if (options.context.thought) parts.push(`Thought: ${options.context.thought}`)
      if (options.context.reasoning) parts.push(`Reasoning: ${options.context.reasoning}`)
      if (options.context.userContent) parts.push(`User Input: ${options.context.userContent}`)
      if (options.context.characterName) parts.push(`Character: ${options.context.characterName}`)
      if (options.context.characterBio) parts.push(`Bio: ${options.context.characterBio}`)
    }

    // Add status
    if (options.status) parts.push(`Status: ${options.status}`)

    // Add tags if present
    if (options.tags && options.tags.length > 0) {
      parts.push(`Tags: ${options.tags.join(", ")}`)
    }

    return parts.join("\n")
  }

  /**
   * Extract tags from memory context
   */
  private extractTags(options: MemoryCreateOptions): string[] {
    const tags: string[] = []

    // Add platform and action tags
    tags.push(options.platform)
    tags.push(options.action)

    // Add status tag
    if (options.status) tags.push(options.status)

    // Add context tags
    if (options.context) {
      if (options.context.topic) tags.push(options.context.topic)
      if (options.context.adjective) tags.push(options.context.adjective)
    }

    // Add any explicit tags
    if (options.tags) {
      tags.push(...options.tags)
    }

    // Return unique tags
    return [...new Set(tags)]
  }

  /**
   * Get feedback patterns from memories
   */
  async getFeedbackPatterns(agentId: string, limit: number = 10): Promise<FeedbackPattern[]> {
    try {
      // Get memories with feedback
      const memoriesWithFeedback = await db
        .select({
          feedback: memoriesTable.feedback,
          action: memoriesTable.action,
          platform: memoriesTable.platform,
          tags: memoriesTable.tags,
        })
        .from(memoriesTable)
        .where(
          and(
            eq(memoriesTable.agentId, agentId),
            sql`${memoriesTable.feedback} IS NOT NULL`,
            sql`(${memoriesTable.feedback}->>'reason') IS NOT NULL`,
          ),
        )
        .limit(100)

      // Group feedback by patterns
      const patternMap = new Map<string, FeedbackPattern>()

      for (const memory of memoriesWithFeedback) {
        const reason = memory.feedback?.reason
        if (!reason) continue

        // Extract key phrases from feedback
        const normalizedReason = reason.toLowerCase()
        let pattern = "general_feedback"

        // Categorize feedback patterns
        if (normalizedReason.includes("hashtag")) pattern = "hashtag_usage"
        else if (normalizedReason.includes("formal") || normalizedReason.includes("casual"))
          pattern = "tone_style"
        else if (
          normalizedReason.includes("length") ||
          normalizedReason.includes("short") ||
          normalizedReason.includes("long")
        )
          pattern = "content_length"
        else if (normalizedReason.includes("emoji")) pattern = "emoji_usage"
        else if (normalizedReason.includes("topic")) pattern = "topic_preference"

        // Update pattern frequency
        const existing = patternMap.get(pattern)
        if (existing) {
          existing.frequency++
          existing.examples.push(reason)
        } else {
          patternMap.set(pattern, {
            pattern,
            frequency: 1,
            examples: [reason],
          })
        }
      }

      // Convert to array and sort by frequency
      return Array.from(patternMap.values())
        .sort((a, b) => b.frequency - a.frequency)
        .slice(0, limit)
    } catch (error) {
      logger.error("Failed to get feedback patterns:", error)
      return []
    }
  }
}
