import { Memory, TemporalDecayConfig } from "./types"
import { MemoryFeedback } from "@squib/db"
import logger from "@squib/logger"

export interface TemporalScore {
  originalImportance: number
  decayedImportance: number
  accessBoost: number
  feedbackAdjustment: number
  finalScore: number
  factors: {
    ageInDays: number
    decayFactor: number
    accessMultiplier: number
    feedbackMultiplier: number
  }
}

export class TemporalDecayEngine {
  private config: TemporalDecayConfig

  constructor(config?: Partial<TemporalDecayConfig>) {
    this.config = {
      halfLife: 30, // 30 days
      minImportance: 0.1,
      accessBoost: 0.1,
      maxAccessBoost: 2.0,
      feedbackMultiplier: 0.5,
      ...config,
    }
  }

  /**
   * Calculate temporal score for a memory including all factors
   */
  calculateTemporalScore(memory: Memory, currentTime?: Date): TemporalScore {
    const now = currentTime || new Date()
    const ageInDays = (now.getTime() - memory.createdAt.getTime()) / (1000 * 60 * 60 * 24)

    // Base exponential decay
    const decayFactor = Math.exp((-Math.log(2) * ageInDays) / this.config.halfLife)
    const decayedImportance = memory.importance * decayFactor

    // Access-based reinforcement
    const accessBoost = Math.min(
      memory.accessCount * this.config.accessBoost,
      this.config.maxAccessBoost,
    )

    // Feedback-based adjustment
    let feedbackAdjustment = 0
    if (memory.feedback?.score) {
      feedbackAdjustment = memory.feedback.score * this.config.feedbackMultiplier
    }

    // Final score with minimum threshold
    const rawScore = decayedImportance + accessBoost + feedbackAdjustment
    const finalScore = Math.max(this.config.minImportance, rawScore)

    return {
      originalImportance: memory.importance,
      decayedImportance,
      accessBoost,
      feedbackAdjustment,
      finalScore,
      factors: {
        ageInDays,
        decayFactor,
        accessMultiplier: accessBoost / Math.max(memory.accessCount, 1),
        feedbackMultiplier: feedbackAdjustment / Math.max(Math.abs(memory.feedback?.score || 0), 1),
      },
    }
  }

  /**
   * Calculate relevance scores for multiple memories
   */
  calculateBatchScores(memories: Memory[], currentTime?: Date): Map<string, TemporalScore> {
    const scores = new Map<string, TemporalScore>()

    for (const memory of memories) {
      scores.set(memory.id, this.calculateTemporalScore(memory, currentTime))
    }

    return scores
  }

  /**
   * Get memories that are candidates for cleanup (very low scores)
   */
  getCleanupCandidates(memories: Memory[], threshold?: number): Memory[] {
    const cleanupThreshold = threshold || this.config.minImportance * 0.5

    return memories.filter((memory) => {
      const score = this.calculateTemporalScore(memory)
      return score.finalScore < cleanupThreshold
    })
  }

  /**
   * Suggest memory importance adjustments based on patterns
   */
  suggestImportanceAdjustments(memories: Memory[]): Array<{
    memoryId: string
    currentImportance: number
    suggestedImportance: number
    reason: string
  }> {
    const suggestions: Array<{
      memoryId: string
      currentImportance: number
      suggestedImportance: number
      reason: string
    }> = []

    for (const memory of memories) {
      const score = this.calculateTemporalScore(memory)
      let newImportance = memory.importance
      let reason = ""

      // Highly accessed memories should be more important
      if (memory.accessCount > 10 && score.accessBoost >= this.config.maxAccessBoost * 0.8) {
        newImportance = Math.min(5.0, memory.importance * 1.5)
        reason = "High access frequency suggests increased importance"
      }

      // Positively rated memories should be boosted
      if (memory.feedback?.score && memory.feedback.score > 0.7) {
        newImportance = Math.min(5.0, memory.importance * 1.3)
        reason = "Positive user feedback suggests increased importance"
      }

      // Negatively rated memories should be decreased
      if (memory.feedback?.score && memory.feedback.score < -0.5) {
        newImportance = Math.max(0.1, memory.importance * 0.7)
        reason = "Negative user feedback suggests decreased importance"
      }

      // Old but frequently accessed memories might need importance boost
      const ageInDays = (new Date().getTime() - memory.createdAt.getTime()) / (1000 * 60 * 60 * 24)
      if (ageInDays > 60 && memory.accessCount > 5) {
        newImportance = Math.min(5.0, memory.importance * 1.2)
        reason = "Old but still relevant - boosting importance"
      }

      if (Math.abs(newImportance - memory.importance) > 0.1) {
        suggestions.push({
          memoryId: memory.id,
          currentImportance: memory.importance,
          suggestedImportance: newImportance,
          reason,
        })
      }
    }

    return suggestions
  }
}

export class FeedbackLearningEngine {
  private feedbackHistory: Map<string, MemoryFeedback[]> = new Map()

  /**
   * Process user feedback and learn patterns
   */
  processFeedback(
    memoryId: string,
    feedback: MemoryFeedback,
  ): {
    adjustedImportance: number
    learnings: string[]
  } {
    // Store feedback history
    if (!this.feedbackHistory.has(memoryId)) {
      this.feedbackHistory.set(memoryId, [])
    }
    this.feedbackHistory.get(memoryId)!.push(feedback)

    const learnings: string[] = []
    let importanceAdjustment = 1.0

    // Analyze feedback type and score
    switch (feedback.type) {
      case "helpful":
        importanceAdjustment = 1.2
        learnings.push("Memory type proven helpful for similar contexts")
        break

      case "excellent":
        importanceAdjustment = 1.5
        learnings.push("Memory highly valued - similar memories should be prioritized")
        break

      case "irrelevant":
        importanceAdjustment = 0.7
        learnings.push("Memory context may be too broad - refine relevance filters")
        break

      case "outdated":
        importanceAdjustment = 0.5
        learnings.push("Memory freshness important for this context - increase decay rate")
        break

      case "inaccurate":
        importanceAdjustment = 0.3
        learnings.push("Memory accuracy issues - improve content validation")
        break
    }

    // Apply numerical score if provided
    if (feedback.score !== undefined) {
      // Score ranges from -1 to 1, convert to multiplier 0.5 to 1.5
      const scoreMultiplier = 1.0 + feedback.score * 0.5
      importanceAdjustment *= scoreMultiplier
    }

    const adjustedImportance = Math.max(0.1, Math.min(5.0, importanceAdjustment))

    logger.debug("Processed memory feedback:", {
      memoryId,
      feedback,
      adjustedImportance,
      learnings,
    })

    return { adjustedImportance, learnings }
  }
}
