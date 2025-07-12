import { MemoryAdapter } from "./MemoryAdapter"
import { TemporalDecayEngine, FeedbackLearningEngine } from "./temporal"
import { CONFIG } from "../config"
import logger from "@squib/logger"
import { Memory } from "./types"

export class TemporalLearningService {
  private memoryAdapter: MemoryAdapter
  private temporalEngine: TemporalDecayEngine
  private feedbackEngine: FeedbackLearningEngine
  private maintenanceInterval: NodeJS.Timeout | null = null
  private isRunning: boolean = false

  constructor() {
    this.memoryAdapter = new MemoryAdapter()

    // Initialize temporal engine with config-based decay settings
    this.temporalEngine = new TemporalDecayEngine({
      halfLife: CONFIG.memory.decay.interaction, // Default to interaction decay
      minImportance: CONFIG.memory.minImportance,
      accessBoost: CONFIG.memory.accessBoost.baseBoost,
      maxAccessBoost: CONFIG.memory.accessBoost.maxBoost,
      feedbackMultiplier: CONFIG.memory.feedbackMultiplier.base,
    })

    this.feedbackEngine = new FeedbackLearningEngine()
  }

  /**
   * Start the temporal learning service
   */
  start(): void {
    if (!CONFIG.memory.temporalLearningEnabled) {
      logger.info("Temporal learning is disabled in config")
      return
    }

    if (this.isRunning) {
      logger.warn("Temporal learning service is already running")
      return
    }

    this.isRunning = true
    logger.info("Starting temporal learning service...")

    // Run initial maintenance
    this.runMaintenance()

    // Set up periodic maintenance
    this.maintenanceInterval = setInterval(() => {
      this.runMaintenance()
    }, CONFIG.memory.maintenanceInterval)

    logger.info(
      `Temporal learning service started with ${CONFIG.memory.maintenanceInterval / 1000 / 60} minute intervals`,
    )
  }

  /**
   * Stop the temporal learning service
   */
  stop(): void {
    if (!this.isRunning) {
      return
    }

    this.isRunning = false

    if (this.maintenanceInterval) {
      clearInterval(this.maintenanceInterval)
      this.maintenanceInterval = null
    }

    logger.info("Temporal learning service stopped")
  }

  /**
   * Run memory maintenance for all agents
   */
  private async runMaintenance(): Promise<void> {
    try {
      logger.info("Starting memory maintenance cycle...")

      // Get all unique agent IDs that have memories
      const agentIds = await this.getAgentsWithMemories()

      let totalProcessed = 0
      let totalCleaned = 0
      let totalAdjusted = 0

      for (const agentId of agentIds) {
        try {
          const result = await this.runAgentMaintenance(agentId)
          totalProcessed += result.processed
          totalCleaned += result.cleaned
          totalAdjusted += result.adjusted
        } catch (error) {
          logger.error(`Failed to run maintenance for agent ${agentId}:`, error)
        }
      }

      logger.info(
        `Memory maintenance complete: ${totalProcessed} processed, ${totalAdjusted} adjusted, ${totalCleaned} cleaned`,
      )
    } catch (error) {
      logger.error("Failed to run memory maintenance:", error)
    }
  }

  /**
   * Run maintenance for a specific agent
   */
  async runAgentMaintenance(agentId: string): Promise<{
    processed: number
    cleaned: number
    adjusted: number
  }> {
    let processed = 0
    let cleaned = 0
    let adjusted = 0

    try {
      // Get recent memories for this agent
      const recentMemories = await this.memoryAdapter.searchMemories({
        agentId,
        createdAfter: new Date(Date.now() - CONFIG.memory.cleanup.maxAge * 24 * 60 * 60 * 1000),
        limit: 1000, // Process in batches
        orderBy: "recency",
      })

      processed = recentMemories.memories.length

      if (recentMemories.memories.length === 0) {
        return { processed, cleaned, adjusted }
      }

      // Apply temporal decay adjustments
      const adjustmentSuggestions = this.temporalEngine.suggestImportanceAdjustments(
        recentMemories.memories,
      )

      for (const suggestion of adjustmentSuggestions) {
        try {
          await this.memoryAdapter.updateMemory(suggestion.memoryId, agentId, {
            importance: suggestion.suggestedImportance,
          })
          adjusted++
        } catch (error) {
          logger.warn(`Failed to update memory ${suggestion.memoryId}:`, error)
        }
      }

      // Clean up low-importance memories if enabled
      if (CONFIG.memory.cleanup.enabled) {
        const cleanupCandidates = this.temporalEngine.getCleanupCandidates(
          recentMemories.memories,
          CONFIG.memory.cleanup.deleteThreshold,
        )

        for (const memory of cleanupCandidates.slice(0, CONFIG.memory.cleanup.batchSize)) {
          try {
            await this.memoryAdapter.deleteMemory(memory.id, agentId)
            cleaned++
          } catch (error) {
            logger.warn(`Failed to delete memory ${memory.id}:`, error)
          }
        }
      }

      logger.debug(
        `Agent ${agentId} maintenance: ${processed} processed, ${adjusted} adjusted, ${cleaned} cleaned`,
      )
    } catch (error) {
      logger.error(`Failed to run maintenance for agent ${agentId}:`, error)
    }

    return { processed, cleaned, adjusted }
  }

  /**
   * Apply type-specific decay rates to a memory
   */
  applyTypeSpecificDecay(memory: Memory): number {
    const baseImportance = memory.importance

    // Get decay rate based on memory type
    let halfLife = CONFIG.memory.decay[memory.type] || CONFIG.memory.decay.interaction

    // For interaction memories, check if they have action-specific metadata
    if (memory.type === "interaction" && memory.metadata?.actionType) {
      const actionType = memory.metadata.actionType
      halfLife =
        CONFIG.memory.actionDecay[actionType as keyof typeof CONFIG.memory.actionDecay] || halfLife
    }

    // Create a temporary temporal engine with this specific half-life
    const typeSpecificEngine = new TemporalDecayEngine({
      halfLife,
      minImportance: CONFIG.memory.minImportance,
      accessBoost: CONFIG.memory.accessBoost.baseBoost,
      maxAccessBoost: CONFIG.memory.accessBoost.maxBoost,
      feedbackMultiplier: CONFIG.memory.feedbackMultiplier.base,
    })

    const temporalScore = typeSpecificEngine.calculateTemporalScore(memory)
    return temporalScore.finalScore
  }

  /**
   * Process user feedback and update memory accordingly
   */
  async processFeedback(
    memoryId: string,
    agentId: string,
    feedback: {
      type: "approval" | "rejection" | "user_feedback"
      score?: number // -1 to 1
      feedbackText?: string
      userId?: string
    },
  ): Promise<void> {
    try {
      const memory = await this.memoryAdapter.getMemory(memoryId, agentId)
      if (!memory) {
        logger.warn(`Memory ${memoryId} not found for feedback processing`)
        return
      }

      let importanceAdjustment = 0
      let feedbackScore = 0
      let feedbackType: "helpful" | "irrelevant" | "excellent" | "inaccurate" | "outdated" =
        "helpful"

      switch (feedback.type) {
        case "approval":
          importanceAdjustment = CONFIG.actionFeedback.approvalBoost
          feedbackScore = CONFIG.memory.feedbackMultiplier.approval
          feedbackType = "helpful"
          break

        case "rejection":
          importanceAdjustment = CONFIG.actionFeedback.rejectionPenalty
          feedbackScore = CONFIG.memory.feedbackMultiplier.rejection
          feedbackType = "irrelevant"
          break

        case "user_feedback":
          if (feedback.feedbackText) {
            const sentiment = this.analyzeFeedbackSentiment(feedback.feedbackText)
            importanceAdjustment = CONFIG.actionFeedback.feedbackImpact[sentiment]
            feedbackScore =
              feedback.score ||
              (sentiment === "positive" ? 0.5 : sentiment === "negative" ? -0.5 : 0)
            feedbackType = this.mapSentimentToFeedbackType(sentiment)
          }
          break
      }

      // Calculate new importance
      const newImportance = Math.max(
        CONFIG.memory.minImportance,
        Math.min(5.0, memory.importance + importanceAdjustment),
      )

      // Update memory with feedback
      await this.memoryAdapter.updateMemory(memoryId, agentId, {
        importance: newImportance,
        feedback: {
          score: feedbackScore,
          type: feedbackType,
          reason: feedback.feedbackText || `${feedback.type} feedback`,
          userId: feedback.userId,
          timestamp: new Date(),
        },
      })

      logger.info(`Processed ${feedback.type} feedback for memory ${memoryId}`, {
        oldImportance: memory.importance,
        newImportance,
        feedbackScore,
        feedbackType,
      })
    } catch (error) {
      logger.error(`Failed to process feedback for memory ${memoryId}:`, error)
      throw error
    }
  }

  /**
   * Analyze feedback text sentiment
   */
  private analyzeFeedbackSentiment(feedbackText: string): "positive" | "negative" | "neutral" {
    const text = feedbackText.toLowerCase()

    // Positive indicators
    const positiveWords = [
      "good",
      "great",
      "excellent",
      "perfect",
      "awesome",
      "helpful",
      "useful",
      "valuable",
      "smart",
      "clever",
      "appropriate",
      "relevant",
      "accurate",
      "well done",
      "nice",
    ]

    // Negative indicators
    const negativeWords = [
      "bad",
      "terrible",
      "awful",
      "inappropriate",
      "irrelevant",
      "useless",
      "stupid",
      "wrong",
      "inaccurate",
      "poor",
      "horrible",
      "offensive",
      "harmful",
      "misleading",
    ]

    let positiveCount = 0
    let negativeCount = 0

    for (const word of positiveWords) {
      if (text.includes(word)) positiveCount++
    }

    for (const word of negativeWords) {
      if (text.includes(word)) negativeCount++
    }

    if (positiveCount > negativeCount) return "positive"
    if (negativeCount > positiveCount) return "negative"
    return "neutral"
  }

  /**
   * Map sentiment to feedback type
   */
  private mapSentimentToFeedbackType(
    sentiment: string,
  ): "helpful" | "irrelevant" | "excellent" | "inaccurate" | "outdated" {
    switch (sentiment) {
      case "positive":
        return "helpful"
      case "negative":
        return "irrelevant"
      default:
        return "helpful"
    }
  }

  /**
   * Get all agent IDs that have memories
   */
  private async getAgentsWithMemories(): Promise<string[]> {
    try {
      const { db, memoriesTable, sql } = await import("@squib/db")

      const result = await db
        .select({
          agentId: memoriesTable.agentId,
        })
        .from(memoriesTable)
        .groupBy(memoriesTable.agentId)

      return result.map((row) => row.agentId)
    } catch (error) {
      logger.error("Failed to get agents with memories:", error)
      return []
    }
  }

  /**
   * Get service status
   */
  getStatus(): {
    isRunning: boolean
    lastMaintenance?: Date
    config: typeof CONFIG.memory
  } {
    return {
      isRunning: this.isRunning,
      config: CONFIG.memory,
    }
  }
}
