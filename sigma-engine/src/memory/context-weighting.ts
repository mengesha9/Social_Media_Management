import { Memory, ContextWeightingConfig } from "./types"
import { MemoryAdapter } from "./MemoryAdapter"
import { EmbeddingService } from "./embedding"
import logger from "@squib/logger"
import { CONFIG } from "../config"

export class ContextWeightingService {
  private memoryAdapter: MemoryAdapter
  private embeddingService: EmbeddingService
  private config: ContextWeightingConfig

  constructor(
    memoryAdapter: MemoryAdapter,
    embeddingService?: EmbeddingService,
    config?: Partial<ContextWeightingConfig>,
  ) {
    this.memoryAdapter = memoryAdapter
    this.embeddingService = embeddingService || new EmbeddingService()

    // Default configuration
    this.config = {
      recencyWeight: 0.3,
      relevanceWeight: 0.4,
      feedbackWeight: 0.2,
      engagementWeight: 0.1,
      recencyDecayHalfLife: 7, // days
      relevanceDecayHalfLife: 30, // days
      maxWeightBoost: 2.0,
      minWeightFloor: 0.1,
      ...config,
    }
  }

  /**
   * Apply context weighting to memories
   */
  async applyContextWeighting(
    memories: Memory[],
    context: {
      query?: string
      queryEmbedding?: number[]
      platform?: string
      actionType?: string
      currentTime?: Date
      userEngagement?: Record<string, number>
      recentTopics?: string[]
      userPreferences?: Record<string, any>
    },
  ): Promise<Memory[]> {
    try {
      const currentTime = context.currentTime || new Date()
      const weightedMemories: Memory[] = []

      for (const memory of memories) {
        const contextWeight = await this.calculateContextWeight(memory, context, currentTime)

        // Apply context weight to memory
        const weightedMemory = {
          ...memory,
          contextWeight,
          // Adjust importance based on context weight
          importance: Math.max(
            this.config.minWeightFloor,
            Math.min(
              memory.importance * contextWeight.finalWeight,
              memory.importance * this.config.maxWeightBoost,
            ),
          ),
        }

        weightedMemories.push(weightedMemory)
      }

      // Sort by final weighted importance
      weightedMemories.sort((a, b) => b.importance - a.importance)

      logger.debug(`Applied context weighting to ${memories.length} memories`, {
        averageWeight:
          weightedMemories.reduce((sum, m) => sum + (m.contextWeight?.finalWeight || 1), 0) /
          weightedMemories.length,
        topWeight: weightedMemories[0]?.contextWeight?.finalWeight || 0,
      })

      return weightedMemories
    } catch (error) {
      logger.error("Failed to apply context weighting:", error)
      return memories
    }
  }

  /**
   * Get context-weighted memories for content generation
   */
  async getContextWeightedMemories(
    agentId: string,
    context: {
      query?: string
      platform: string
      actionType: string
      topic?: string
      adjective?: string
      recentContent?: string[]
      userPreferences?: Record<string, any>
    },
    options: {
      limit?: number
      minImportance?: number
      timeWindow?: number // days
    } = {},
  ): Promise<{
    memories: Memory[]
    weightingInsights: {
      averageRecencyWeight: number
      averageRelevanceWeight: number
      averageFeedbackWeight: number
      averageEngagementWeight: number
      topWeightedMemories: Array<{
        id: string
        content: string
        finalWeight: number
        weightBreakdown: any
      }>
    }
  }> {
    try {
      // Build search query
      const searchQuery = this.buildSearchQuery(context)

      // Get memories from adapter
      const searchResult = await this.memoryAdapter.searchMemories({
        agentId,
        query: searchQuery,
        limit: (options.limit || 20) * 2, // Get extra to filter after weighting
        minImportance: options.minImportance || 0.1,
        createdAfter: options.timeWindow
          ? new Date(Date.now() - options.timeWindow * 24 * 60 * 60 * 1000)
          : undefined,
        orderBy: "relevance",
      })

      // Apply context weighting
      const weightedMemories = await this.applyContextWeighting(searchResult.memories, {
        query: searchQuery,
        platform: context.platform,
        actionType: context.actionType,
        userPreferences: context.userPreferences,
        recentTopics: context.recentContent,
      })

      // Take top results after weighting
      const finalMemories = weightedMemories.slice(0, options.limit || 20)

      // Calculate insights
      const weightingInsights = this.calculateWeightingInsights(finalMemories)

      return {
        memories: finalMemories,
        weightingInsights,
      }
    } catch (error) {
      logger.error("Failed to get context-weighted memories:", error)
      return {
        memories: [],
        weightingInsights: {
          averageRecencyWeight: 0,
          averageRelevanceWeight: 0,
          averageFeedbackWeight: 0,
          averageEngagementWeight: 0,
          topWeightedMemories: [],
        },
      }
    }
  }

  /**
   * Build structured context for LLM prompts
   */
  buildStructuredContext(
    memories: Memory[],
    context: {
      platform: string
      actionType: string
      topic?: string
      adjective?: string
    },
  ): {
    recentSuccesses: string[]
    userPreferences: string[]
    avoidancePatterns: string[]
    topicInsights: string[]
    styleGuidelines: string[]
  } {
    const structuredContext = {
      recentSuccesses: [] as string[],
      userPreferences: [] as string[],
      avoidancePatterns: [] as string[],
      topicInsights: [] as string[],
      styleGuidelines: [] as string[],
    }

    // Group memories by type and weight
    const highWeightMemories = memories.filter(
      (m) => m.contextWeight && m.contextWeight.finalWeight > 1.2,
    )

    const positiveFeedbackMemories = memories.filter(
      (m) => m.feedback && m.feedback.score && m.feedback.score > 0.3,
    )

    const negativeFeedbackMemories = memories.filter(
      (m) => m.feedback && m.feedback.score && m.feedback.score < -0.3,
    )

    // Extract recent successes
    positiveFeedbackMemories.slice(0, 3).forEach((memory) => {
      structuredContext.recentSuccesses.push(
        `"${memory.content.text.slice(0, 100)}..." (${memory.feedback?.type})`,
      )
    })

    // Extract user preferences
    highWeightMemories.forEach((memory) => {
      if (memory.metadata?.selectedTopic) {
        structuredContext.userPreferences.push(
          `Prefers content about ${memory.metadata.selectedTopic}`,
        )
      }
      if (memory.metadata?.selectedAdjective) {
        structuredContext.userPreferences.push(`Favors ${memory.metadata.selectedAdjective} tone`)
      }
    })

    // Extract avoidance patterns
    negativeFeedbackMemories.forEach((memory) => {
      if (memory.feedback?.reason) {
        structuredContext.avoidancePatterns.push(`Avoid: ${memory.feedback.reason}`)
      }
    })

    // Extract topic insights
    const topicMemories = memories.filter((m) => m.metadata?.selectedTopic === context.topic)

    topicMemories.slice(0, 3).forEach((memory) => {
      structuredContext.topicInsights.push(
        `${context.topic}: "${memory.content.text.slice(0, 80)}..."`,
      )
    })

    // Extract style guidelines
    memories.forEach((memory) => {
      if (memory.metadata?.thought) {
        structuredContext.styleGuidelines.push(
          `Style note: ${memory.metadata.thought.slice(0, 100)}...`,
        )
      }
    })

    // Remove duplicates and limit length
    Object.keys(structuredContext).forEach((key) => {
      const keyTyped = key as keyof typeof structuredContext
      structuredContext[keyTyped] = [...new Set(structuredContext[keyTyped])].slice(0, 5)
    })

    return structuredContext
  }

  /**
   * Calculate context weight for a memory
   */
  private async calculateContextWeight(
    memory: Memory,
    context: {
      query?: string
      queryEmbedding?: number[]
      platform?: string
      actionType?: string
      currentTime?: Date
      userEngagement?: Record<string, number>
      recentTopics?: string[]
      userPreferences?: Record<string, any>
    },
    currentTime: Date,
  ): Promise<{
    recencyWeight: number
    relevanceWeight: number
    feedbackWeight: number
    engagementWeight: number
    finalWeight: number
  }> {
    // Calculate recency weight
    const recencyWeight = this.calculateRecencyWeight(memory, currentTime)

    // Calculate relevance weight
    const relevanceWeight = await this.calculateRelevanceWeight(memory, context)

    // Calculate feedback weight
    const feedbackWeight = this.calculateFeedbackWeight(memory)

    // Calculate engagement weight
    const engagementWeight = this.calculateEngagementWeight(memory, context)

    // Combine weights
    const finalWeight =
      recencyWeight * this.config.recencyWeight +
      relevanceWeight * this.config.relevanceWeight +
      feedbackWeight * this.config.feedbackWeight +
      engagementWeight * this.config.engagementWeight

    return {
      recencyWeight,
      relevanceWeight,
      feedbackWeight,
      engagementWeight,
      finalWeight: Math.max(this.config.minWeightFloor, finalWeight),
    }
  }

  /**
   * Calculate recency weight
   */
  private calculateRecencyWeight(memory: Memory, currentTime: Date): number {
    const ageInDays = (currentTime.getTime() - memory.createdAt.getTime()) / (24 * 60 * 60 * 1000)

    // Exponential decay based on age
    const decayFactor = Math.exp((-Math.log(2) * ageInDays) / this.config.recencyDecayHalfLife)

    // Boost for recently accessed memories
    const accessRecency = memory.lastAccessed
      ? (currentTime.getTime() - memory.lastAccessed.getTime()) / (24 * 60 * 60 * 1000)
      : ageInDays

    const accessBoost = Math.exp(
      (-Math.log(2) * accessRecency) / (this.config.recencyDecayHalfLife / 2),
    )

    return Math.max(0.1, decayFactor * 0.7 + accessBoost * 0.3)
  }

  /**
   * Calculate relevance weight
   */
  private async calculateRelevanceWeight(
    memory: Memory,
    context: {
      query?: string
      queryEmbedding?: number[]
      platform?: string
      actionType?: string
      recentTopics?: string[]
      userPreferences?: Record<string, any>
    },
  ): Promise<number> {
    let relevanceScore = 0.5 // Base relevance

    // Platform relevance
    if (context.platform && memory.metadata?.platform === context.platform) {
      relevanceScore += 0.2
    }

    // Action type relevance
    if (context.actionType && memory.metadata?.actionType === context.actionType) {
      relevanceScore += 0.2
    }

    // Topic relevance
    if (context.recentTopics && memory.metadata?.selectedTopic) {
      if (context.recentTopics.includes(memory.metadata.selectedTopic)) {
        relevanceScore += 0.3
      }
    }

    // Semantic similarity (if available)
    if (context.query && memory.similarity) {
      relevanceScore += memory.similarity * 0.4
    }

    // User preference alignment
    if (context.userPreferences && memory.metadata) {
      const alignmentScore = this.calculatePreferenceAlignment(
        memory.metadata,
        context.userPreferences,
      )
      relevanceScore += alignmentScore * 0.3
    }

    // Decay relevance over time
    const ageInDays = (new Date().getTime() - memory.createdAt.getTime()) / (24 * 60 * 60 * 1000)
    const relevanceDecay = Math.exp((-Math.log(2) * ageInDays) / this.config.relevanceDecayHalfLife)

    return Math.max(0.1, relevanceScore * relevanceDecay)
  }

  /**
   * Calculate feedback weight
   */
  private calculateFeedbackWeight(memory: Memory): number {
    if (!memory.feedback) {
      return 0.5 // Neutral weight for no feedback
    }

    let feedbackScore = 0.5

    // Score-based adjustment
    if (memory.feedback.score !== undefined) {
      // Convert -1 to 1 scale to 0.1 to 1.0 scale
      feedbackScore = 0.55 + memory.feedback.score * 0.45
    }

    // Type-based adjustment
    switch (memory.feedback.type) {
      case "excellent":
        feedbackScore = Math.max(feedbackScore, 0.9)
        break
      case "helpful":
        feedbackScore = Math.max(feedbackScore, 0.7)
        break
      case "irrelevant":
        feedbackScore = Math.min(feedbackScore, 0.3)
        break
      case "inaccurate":
        feedbackScore = Math.min(feedbackScore, 0.2)
        break
      case "outdated":
        feedbackScore = Math.min(feedbackScore, 0.4)
        break
    }

    // Boost for detailed feedback
    if (memory.feedback.reason && memory.feedback.reason.length > 20) {
      feedbackScore += 0.1
    }

    return Math.max(0.1, Math.min(1.0, feedbackScore))
  }

  /**
   * Calculate engagement weight
   */
  private calculateEngagementWeight(
    memory: Memory,
    context: {
      userEngagement?: Record<string, number>
    },
  ): number {
    let engagementScore = 0.5

    // Access count based engagement
    if (memory.accessCount > 0) {
      // Logarithmic scale for access count
      engagementScore += Math.min(0.3, Math.log10(memory.accessCount + 1) * 0.15)
    }

    // User engagement data
    if (context.userEngagement && memory.userId) {
      const userEngagement = context.userEngagement[memory.userId] || 0
      engagementScore += Math.min(0.2, userEngagement * 0.2)
    }

    // Platform-specific engagement
    if (memory.metadata?.engagement) {
      const engagement = memory.metadata.engagement
      const totalEngagement =
        (engagement.likes || 0) + (engagement.reposts || 0) + (engagement.replies || 0)

      if (totalEngagement > 0) {
        engagementScore += Math.min(0.3, Math.log10(totalEngagement + 1) * 0.1)
      }
    }

    return Math.max(0.1, Math.min(1.0, engagementScore))
  }

  /**
   * Calculate preference alignment
   */
  private calculatePreferenceAlignment(
    memoryMetadata: Record<string, any>,
    userPreferences: Record<string, any>,
  ): number {
    let alignmentScore = 0
    let totalChecks = 0

    // Check topic alignment
    if (memoryMetadata.selectedTopic && userPreferences.favoriteTopics) {
      totalChecks++
      if (userPreferences.favoriteTopics.includes(memoryMetadata.selectedTopic)) {
        alignmentScore += 1
      }
    }

    // Check adjective alignment
    if (memoryMetadata.selectedAdjective && userPreferences.preferredTone) {
      totalChecks++
      if (userPreferences.preferredTone.includes(memoryMetadata.selectedAdjective)) {
        alignmentScore += 1
      }
    }

    // Check platform alignment
    if (memoryMetadata.platform && userPreferences.activePlatforms) {
      totalChecks++
      if (userPreferences.activePlatforms.includes(memoryMetadata.platform)) {
        alignmentScore += 1
      }
    }

    return totalChecks > 0 ? alignmentScore / totalChecks : 0.5
  }

  /**
   * Build search query from context
   */
  private buildSearchQuery(context: {
    query?: string
    platform: string
    actionType: string
    topic?: string
    adjective?: string
  }): string {
    const parts = [
      context.query || "",
      context.platform,
      context.actionType,
      context.topic || "",
      context.adjective || "",
    ]

    return parts.filter(Boolean).join(" ")
  }

  /**
   * Calculate weighting insights
   */
  private calculateWeightingInsights(memories: Memory[]): {
    averageRecencyWeight: number
    averageRelevanceWeight: number
    averageFeedbackWeight: number
    averageEngagementWeight: number
    topWeightedMemories: Array<{
      id: string
      content: string
      finalWeight: number
      weightBreakdown: any
    }>
  } {
    const memoryWeights = memories.filter((m) => m.contextWeight)

    if (memoryWeights.length === 0) {
      return {
        averageRecencyWeight: 0,
        averageRelevanceWeight: 0,
        averageFeedbackWeight: 0,
        averageEngagementWeight: 0,
        topWeightedMemories: [],
      }
    }

    const averageRecencyWeight =
      memoryWeights.reduce((sum, m) => sum + (m.contextWeight?.recencyWeight || 0), 0) /
      memoryWeights.length

    const averageRelevanceWeight =
      memoryWeights.reduce((sum, m) => sum + (m.contextWeight?.relevanceWeight || 0), 0) /
      memoryWeights.length

    const averageFeedbackWeight =
      memoryWeights.reduce((sum, m) => sum + (m.contextWeight?.feedbackWeight || 0), 0) /
      memoryWeights.length

    const averageEngagementWeight =
      memoryWeights.reduce((sum, m) => sum + (m.contextWeight?.engagementWeight || 0), 0) /
      memoryWeights.length

    const topWeightedMemories = memoryWeights
      .sort((a, b) => (b.contextWeight?.finalWeight || 0) - (a.contextWeight?.finalWeight || 0))
      .slice(0, 5)
      .map((memory) => ({
        id: memory.id,
        content: memory.content.text.slice(0, 100),
        finalWeight: memory.contextWeight?.finalWeight || 0,
        weightBreakdown: memory.contextWeight,
      }))

    return {
      averageRecencyWeight,
      averageRelevanceWeight,
      averageFeedbackWeight,
      averageEngagementWeight,
      topWeightedMemories,
    }
  }

  /**
   * Update context weighting configuration
   */
  updateConfiguration(newConfig: Partial<ContextWeightingConfig>): void {
    this.config = {
      ...this.config,
      ...newConfig,
    }

    logger.info("Context weighting configuration updated", newConfig)
  }

  /**
   * Get current configuration
   */
  getConfiguration(): ContextWeightingConfig {
    return { ...this.config }
  }
}
