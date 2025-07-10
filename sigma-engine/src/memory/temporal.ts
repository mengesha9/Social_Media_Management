import { Memory, TemporalDecayConfig } from "./types"
import { MemoryFeedback } from "@squib/db"
import { logger } from "../utils/logger"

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
    const ageInDays =
      (now.getTime() - memory.createdAt.getTime()) / (1000 * 60 * 60 * 24)

    // Base exponential decay
    const decayFactor = Math.exp(
      (-Math.log(2) * ageInDays) / this.config.halfLife
    )
    const decayedImportance = memory.importance * decayFactor

    // Access-based reinforcement
    const accessBoost = Math.min(
      memory.accessCount * this.config.accessBoost,
      this.config.maxAccessBoost
    )

    // Feedback-based adjustment
    let feedbackAdjustment = 0
    if (memory.feedback?.score) {
      feedbackAdjustment =
        memory.feedback.score * this.config.feedbackMultiplier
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
        feedbackMultiplier:
          feedbackAdjustment /
          Math.max(Math.abs(memory.feedback?.score || 0), 1),
      },
    }
  }

  /**
   * Calculate relevance scores for multiple memories
   */
  calculateBatchScores(
    memories: Memory[],
    currentTime?: Date
  ): Map<string, TemporalScore> {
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
      if (
        memory.accessCount > 10 &&
        score.accessBoost >= this.config.maxAccessBoost * 0.8
      ) {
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
      const ageInDays =
        (new Date().getTime() - memory.createdAt.getTime()) /
        (1000 * 60 * 60 * 24)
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
    feedback: MemoryFeedback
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
        learnings.push(
          "Memory highly valued - similar memories should be prioritized"
        )
        break

      case "irrelevant":
        importanceAdjustment = 0.7
        learnings.push(
          "Memory context may be too broad - refine relevance filters"
        )
        break

      case "outdated":
        importanceAdjustment = 0.5
        learnings.push(
          "Memory freshness important for this context - increase decay rate"
        )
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

    const adjustedImportance = Math.max(
      0.1,
      Math.min(5.0, importanceAdjustment)
    )

    logger.debug("Processed memory feedback:", {
      memoryId,
      feedback,
      adjustedImportance,
      learnings,
    })

    return { adjustedImportance, learnings }
  }

  /**
   * Analyze feedback patterns to improve the system
   */
  analyzeFeedbackPatterns(): {
    insights: string[]
    recommendations: string[]
    metrics: {
      totalFeedback: number
      averageScore: number
      helpfulRatio: number
      irrelevantRatio: number
    }
  } {
    const allFeedback: MemoryFeedback[] = []
    for (const feedbackList of this.feedbackHistory.values()) {
      allFeedback.push(...feedbackList)
    }

    if (allFeedback.length === 0) {
      return {
        insights: ["No feedback data available yet"],
        recommendations: [
          "Start collecting user feedback to improve memory relevance",
        ],
        metrics: {
          totalFeedback: 0,
          averageScore: 0,
          helpfulRatio: 0,
          irrelevantRatio: 0,
        },
      }
    }

    // Calculate metrics
    const totalFeedback = allFeedback.length
    const scoresWithValue = allFeedback.filter((f) => f.score !== undefined)
    const averageScore =
      scoresWithValue.length > 0
        ? scoresWithValue.reduce((sum, f) => sum + (f.score || 0), 0) /
          scoresWithValue.length
        : 0

    const helpfulCount = allFeedback.filter(
      (f) => f.type === "helpful" || f.type === "excellent"
    ).length
    const irrelevantCount = allFeedback.filter(
      (f) => f.type === "irrelevant" || f.type === "outdated"
    ).length

    const helpfulRatio = helpfulCount / totalFeedback
    const irrelevantRatio = irrelevantCount / totalFeedback

    // Generate insights
    const insights: string[] = []

    if (averageScore > 0.5) {
      insights.push("Memory system performing well with positive user feedback")
    } else if (averageScore < -0.2) {
      insights.push(
        "Memory relevance needs improvement - many negative ratings"
      )
    }

    if (helpfulRatio > 0.6) {
      insights.push("High ratio of helpful memories - good context matching")
    } else if (helpfulRatio < 0.3) {
      insights.push(
        "Low helpful ratio - may need better filtering or context understanding"
      )
    }

    if (irrelevantRatio > 0.4) {
      insights.push("High irrelevant ratio - context scoping may be too broad")
    }

    // Generate recommendations
    const recommendations: string[] = []

    if (averageScore < 0) {
      recommendations.push(
        "Improve memory relevance by tightening similarity thresholds"
      )
      recommendations.push(
        "Consider increasing temporal decay to prioritize recent memories"
      )
    }

    if (irrelevantRatio > 0.3) {
      recommendations.push("Implement more specific context scoping")
      recommendations.push("Add content-type specific relevance filters")
    }

    if (helpfulRatio < 0.4) {
      recommendations.push(
        "Enhance embedding quality with better content preprocessing"
      )
      recommendations.push(
        "Consider user-specific personalization of memory ranking"
      )
    }

    return {
      insights,
      recommendations,
      metrics: {
        totalFeedback,
        averageScore,
        helpfulRatio,
        irrelevantRatio,
      },
    }
  }

  /**
   * Get personalized memory scoring based on user feedback history
   */
  getPersonalizedScoring(userId: string): {
    preferredTypes: string[]
    avoidedTypes: string[]
    scoreAdjustments: Record<string, number>
  } {
    // This would normally use user-specific feedback data
    // For now, return general patterns
    return {
      preferredTypes: ["helpful", "excellent"],
      avoidedTypes: ["irrelevant", "outdated"],
      scoreAdjustments: {
        knowledge: 1.1, // Users generally find knowledge memories helpful
        interaction: 1.2, // Social context is usually valuable
        system: 0.8, // System messages are less preferred
      },
    }
  }

  /**
   * Apply learned patterns to improve memory scoring
   */
  applyLearnings(memories: Memory[], userId?: string): Memory[] {
    const personalizedScoring = userId
      ? this.getPersonalizedScoring(userId)
      : null

    return memories.map((memory) => {
      let adjustedImportance = memory.importance

      // Apply type-based adjustments if personalization is available
      if (personalizedScoring) {
        const typeAdjustment =
          personalizedScoring.scoreAdjustments[memory.type] || 1.0
        adjustedImportance *= typeAdjustment
      }

      // Apply feedback-based adjustments if feedback exists
      if (memory.feedback) {
        const { adjustedImportance: feedbackAdjustment } = this.processFeedback(
          memory.id,
          memory.feedback
        )
        adjustedImportance *= feedbackAdjustment
      }

      return {
        ...memory,
        importance: Math.max(0.1, Math.min(5.0, adjustedImportance)),
      }
    })
  }

  /**
   * Generate feedback prompt for users
   */
  generateFeedbackPrompt(memory: Memory): {
    question: string
    options: Array<{
      value: MemoryFeedback["type"]
      label: string
      description: string
    }>
  } {
    const baseQuestion =
      "How helpful was this information for the current context?"

    const options: Array<{
      value: MemoryFeedback["type"]
      label: string
      description: string
    }> = [
      {
        value: "excellent",
        label: "Very Helpful",
        description: "This memory was exactly what was needed",
      },
      {
        value: "helpful",
        label: "Helpful",
        description: "This memory provided useful context",
      },
      {
        value: "irrelevant",
        label: "Not Relevant",
        description: "This memory didn't match the current situation",
      },
      {
        value: "outdated",
        label: "Outdated",
        description: "This information is no longer current",
      },
      {
        value: "inaccurate",
        label: "Inaccurate",
        description: "This information appears to be incorrect",
      },
    ]

    return { question: baseQuestion, options }
  }
}
