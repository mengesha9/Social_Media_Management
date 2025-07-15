import { MemoryAdapter } from "./MemoryAdapter"
import { MemoryClusteringService } from "./clustering"
import {
  Memory,
  CharacterEvolutionState,
  PendingCharacterChange,
  AppliedCharacterChange,
} from "./types"
import { agentsTable, MemoryFeedback } from "@squib/db"
import { charactersTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import callLLM from "@squib/llm"
import { z } from "zod"
import { ANTHROPIC_KEY } from "../index"
import { CONFIG } from "../config"
import Together from "together-ai"

// Schema for character evolution analysis
const evolutionAnalysisSchema = z.object({
  shouldEvolve: z.boolean(),
  changes: z.array(
    z.object({
      property: z.string(),
      currentValue: z.array(z.string()),
      suggestedValue: z.array(z.string()),
      changeType: z.enum(["add", "modify", "remove"]),
      reasoning: z.string(),
      confidence: z.number().min(0).max(1),
      urgency: z.enum(["low", "medium", "high"]),
    }),
  ),
  analysis: z.string(),
})

// Schema for character change summaries
const changeSummariesSchema = z.object({
  summaries: z.array(z.string().max(200)).min(1).max(10),
})

export class CharacterEvolutionService {
  private memoryAdapter: MemoryAdapter
  private clusteringService: MemoryClusteringService
  private evolutionStates: Map<string, CharacterEvolutionState> = new Map()
  private togetherClient: Together

  // Default thresholds (lowered for testing)
  private readonly DEFAULT_CONSISTENCY_THRESHOLD = 0.8 // Was 0.8 - lowered for testing
  private readonly DEFAULT_TIME_WINDOW_DAYS = 30
  private readonly DEFAULT_MIN_FEEDBACK_COUNT = 3 // Was 5 - lowered for testing
  private readonly MAX_PENDING_CHANGES = 10

  constructor(memoryAdapter: MemoryAdapter, clusteringService: MemoryClusteringService) {
    this.memoryAdapter = memoryAdapter
    this.clusteringService = clusteringService
    this.togetherClient = new Together({
      apiKey: process.env.TOGETHER_API_KEY!,
    })
  }

  /**
   * Generate embedding for text using Together AI
   */
  private async generateEmbedding(text: string): Promise<number[]> {
    try {
      const response = await this.togetherClient.embeddings.create({
        model: "intfloat/multilingual-e5-large-instruct",
        input: text,
      })

      return response.data[0].embedding
    } catch (error) {
      logger.error("Failed to generate embedding:", error)
      throw new Error(`Embedding generation failed: ${error}`)
    }
  }

  /**
   * Calculate cosine similarity between two embeddings
   */
  private cosineSimilarity(embedding1: number[], embedding2: number[]): number {
    if (embedding1.length !== embedding2.length) {
      throw new Error("Embeddings must have the same length")
    }

    let dotProduct = 0
    let norm1 = 0
    let norm2 = 0

    for (let i = 0; i < embedding1.length; i++) {
      dotProduct += embedding1[i] * embedding2[i]
      norm1 += embedding1[i] * embedding1[i]
      norm2 += embedding2[i] * embedding2[i]
    }

    const magnitude = Math.sqrt(norm1) * Math.sqrt(norm2)
    return magnitude === 0 ? 0 : dotProduct / magnitude
  }

  /**
   * Check if two texts are semantically similar using embeddings
   */
  private async isSemanticallySimilar(
    text1: string,
    text2: string,
    threshold?: number,
  ): Promise<boolean> {
    try {
      const similarityThreshold =
        threshold || CONFIG.characterEvolution.similarity.feedbackSimilarityThreshold

      const [embedding1, embedding2] = await Promise.all([
        this.generateEmbedding(text1),
        this.generateEmbedding(text2),
      ])

      const similarity = this.cosineSimilarity(embedding1, embedding2)

      logger.debug(`Semantic similarity between texts:`, {
        text1: text1.slice(0, 50) + (text1.length > 50 ? "..." : ""),
        text2: text2.slice(0, 50) + (text2.length > 50 ? "..." : ""),
        similarity: similarity.toFixed(3),
        threshold: similarityThreshold.toFixed(3),
        isSimilar: similarity >= similarityThreshold,
      })

      return similarity >= similarityThreshold
    } catch (error) {
      logger.error("Failed to calculate semantic similarity:", error)
      // Fallback to basic word matching as before
      return this.basicWordSimilarity(text1, text2)
    }
  }

  /**
   * Fallback basic similarity check using word matching
   */
  private basicWordSimilarity(text1: string, text2: string): boolean {
    const words1 = text1.toLowerCase().split(" ")
    const words2 = text2.toLowerCase().split(" ")
    const commonWords = words1.filter((word) => words2.includes(word))
    return commonWords.length > 0
  }

  /**
   * Calculate sentiment-based weight for feedback
   */
  private calculateSentimentBasedWeight(
    feedback: MemoryFeedback & {
      analysis?: {
        sentiment?: "positive" | "negative" | "neutral"
        confidence?: number
        category?:
          | "content_quality"
          | "style_tone"
          | "appropriateness"
          | "relevance"
          | "timing"
          | "format"
          | "other"
        severity?: "low" | "medium" | "high"
      }
    },
  ): {
    weight: number
    shouldProcessForEvolution: boolean
    priority: "low" | "medium" | "high"
    reasoning: string
  } {
    const config = CONFIG.characterEvolution.sentimentWeighting
    let weight = 1.0 // Base weight
    let shouldProcessForEvolution = false
    let priority: "low" | "medium" | "high" = "medium"
    const reasoningParts: string[] = []

    // Apply category-based weighting
    if (feedback.analysis?.category) {
      const categoryWeight =
        config[feedback.analysis.category as keyof typeof config] || config.other
      weight *= categoryWeight
      reasoningParts.push(`Category ${feedback.analysis.category}: ${categoryWeight}x`)

      // High-priority categories that should always trigger evolution processing
      if (
        ["appropriateness", "content_quality", "relevance"].includes(feedback.analysis.category)
      ) {
        shouldProcessForEvolution = true
        priority = "high"
      }
    }

    // Apply severity-based weighting
    if (feedback.analysis?.severity) {
      const severityWeight =
        config[feedback.analysis.severity as keyof typeof config] || config.medium
      weight *= severityWeight
      reasoningParts.push(`Severity ${feedback.analysis.severity}: ${severityWeight}x`)

      if (feedback.analysis.severity === "high") {
        shouldProcessForEvolution = true
        priority = "high"
      }
    }

    // Apply confidence-based adjustment
    if (feedback.analysis?.confidence) {
      const confidenceAdjustment = 0.5 + feedback.analysis.confidence * 0.5 // 0.5 to 1.0 range
      weight *= confidenceAdjustment
      reasoningParts.push(
        `Confidence ${feedback.analysis.confidence.toFixed(2)}: ${confidenceAdjustment.toFixed(2)}x`,
      )
    }

    // Sentiment-based processing decision
    if (feedback.analysis?.sentiment) {
      if (feedback.analysis.sentiment === "negative") {
        shouldProcessForEvolution = true
        if (priority === "medium") priority = "high"
        reasoningParts.push("Negative sentiment: triggers evolution")
      } else if (feedback.analysis.sentiment === "positive" && weight > 1.2) {
        // Strong positive feedback with high weight should also inform evolution
        shouldProcessForEvolution = true
        reasoningParts.push("Strong positive feedback: triggers evolution")
      }
    }

    // Fallback to score-based processing if no analysis available
    if (!feedback.analysis && feedback.score !== undefined) {
      if (feedback.score < -0.3) {
        shouldProcessForEvolution = true
        priority = "high"
        weight *= 1.5 // Amplify clearly negative feedback
        reasoningParts.push("Negative score: triggers evolution")
      } else if (feedback.score > 0.7) {
        shouldProcessForEvolution = true
        weight *= 1.2 // Moderate amplification for very positive feedback
        reasoningParts.push("High positive score: triggers evolution")
      }
    }

    // Adjust priority based on final weight
    if (weight >= 1.5) {
      priority = "high"
    } else if (weight >= 1.1) {
      priority = "medium"
    } else {
      priority = "low"
    }

    return {
      weight,
      shouldProcessForEvolution,
      priority,
      reasoning: reasoningParts.join(", "),
    }
  }

  /**
   * Process feedback for character evolution with sentiment-based weighting
   */
  async processFeedbackForEvolution(
    memory: Memory,
    feedback: MemoryFeedback,
    agentId: string,
    characterId: string,
  ): Promise<void> {
    try {
      // Get or create evolution state
      const evolutionState = await this.getOrCreateEvolutionState(agentId, characterId)

      // Calculate sentiment-based weight
      const feedbackWithAnalysis = feedback as MemoryFeedback & {
        analysis?: {
          sentiment?: "positive" | "negative" | "neutral"
          confidence?: number
          category?:
            | "content_quality"
            | "style_tone"
            | "appropriateness"
            | "relevance"
            | "timing"
            | "format"
            | "other"
          severity?: "low" | "medium" | "high"
        }
      }
      const sentimentWeight = this.calculateSentimentBasedWeight(feedbackWithAnalysis)

      // Update feedback statistics
      evolutionState.totalFeedbackProcessed++

      logger.debug(`Processing feedback for evolution with sentiment weighting:`, {
        agentId,
        feedbackType: feedback.type,
        score: feedback.score,
        category: feedbackWithAnalysis.analysis?.category,
        sentiment: feedbackWithAnalysis.analysis?.sentiment,
        severity: feedbackWithAnalysis.analysis?.severity,
        weight: sentimentWeight.weight.toFixed(2),
        shouldProcess: sentimentWeight.shouldProcessForEvolution,
        priority: sentimentWeight.priority,
        reasoning: sentimentWeight.reasoning,
      })

      // Process feedback based on sentiment analysis and weighting
      if (sentimentWeight.shouldProcessForEvolution) {
        const feedbackWithAnalysis = feedback as MemoryFeedback & {
          analysis?: {
            sentiment?: "positive" | "negative" | "neutral"
            confidence?: number
            category?:
              | "content_quality"
              | "style_tone"
              | "appropriateness"
              | "relevance"
              | "timing"
              | "format"
              | "other"
            severity?: "low" | "medium" | "high"
          }
        }

        if (
          feedbackWithAnalysis.analysis?.sentiment === "negative" ||
          (feedback.score && feedback.score < 0)
        ) {
          await this.processNegativeFeedback(evolutionState, memory, feedback, sentimentWeight)
        } else if (
          feedbackWithAnalysis.analysis?.sentiment === "positive" ||
          (feedback.score && feedback.score > 0)
        ) {
          await this.processPositiveFeedback(evolutionState, memory, feedback, sentimentWeight)
        }
      }

      // Check if we should trigger evolution analysis
      const shouldAnalyze = await this.shouldTriggerEvolutionAnalysis(evolutionState)

      if (shouldAnalyze) {
        // Update lastEvolutionCheck ONLY when we actually run the analysis
        evolutionState.lastEvolutionCheck = new Date()
        await this.analyzeForEvolution(evolutionState)
      }
    } catch (error) {
      logger.error(`Failed to process feedback for evolution:`, error)
    }
  }

  /**
   * Get character evolution insights
   */
  async getEvolutionInsights(agentId: string): Promise<{
    totalFeedbackProcessed: number
    totalChangesApplied: number
    pendingChanges: PendingCharacterChange[]
    recentChanges: AppliedCharacterChange[]
    readinessScore: number
    recommendations: string[]
  }> {
    try {
      const evolutionState = this.evolutionStates.get(agentId)

      if (!evolutionState) {
        return {
          totalFeedbackProcessed: 0,
          totalChangesApplied: 0,
          pendingChanges: [],
          recentChanges: [],
          readinessScore: 0,
          recommendations: ["No evolution data available yet"],
        }
      }

      // Calculate readiness score based on pending changes
      const readinessScore = this.calculateReadinessScore(evolutionState)

      // Get recent changes (last 30 days)
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      const recentChanges = evolutionState.appliedChanges.filter(
        (change) => change.appliedAt >= thirtyDaysAgo,
      )

      // Generate recommendations
      const recommendations = await this.generateRecommendations(evolutionState)

      return {
        totalFeedbackProcessed: evolutionState.totalFeedbackProcessed,
        totalChangesApplied: evolutionState.totalChangesApplied,
        pendingChanges: evolutionState.pendingChanges,
        recentChanges,
        readinessScore,
        recommendations,
      }
    } catch (error) {
      logger.error("Failed to get evolution insights:", error)
      return {
        totalFeedbackProcessed: 0,
        totalChangesApplied: 0,
        pendingChanges: [],
        recentChanges: [],
        readinessScore: 0,
        recommendations: ["Error retrieving evolution data"],
      }
    }
  }

  /**
   * Apply approved character changes
   */
  async applyCharacterChanges(
    agentId: string,
    changeIds: string[],
    approvedBy: string,
  ): Promise<{
    success: boolean
    appliedChanges: AppliedCharacterChange[]
    errors: string[]
  }> {
    try {
      const evolutionState = this.evolutionStates.get(agentId)
      if (!evolutionState) {
        return {
          success: false,
          appliedChanges: [],
          errors: ["No evolution state found for agent"],
        }
      }

      // Get all pending changes to be applied
      const changesToApply = evolutionState.pendingChanges.filter((change) =>
        changeIds.includes(change.id),
      )

      if (changesToApply.length === 0) {
        return {
          success: false,
          appliedChanges: [],
          errors: ["No valid changes found to apply"],
        }
      }

      const appliedChanges: AppliedCharacterChange[] = []
      const errors: string[] = []

      try {
        let rollbackData: any

        rollbackData = await this.performCharacterUpdate(evolutionState.characterId, changesToApply)

        // Create applied change records for all changes
        for (const change of changesToApply) {
          const appliedChange: AppliedCharacterChange = {
            id: crypto.randomUUID(),
            property: change.property,
            oldValue: change.currentValue,
            newValue: change.suggestedValue,
            changeType: change.changeType,
            reason: `Applied based on ${change.supportingFeedbackCount} feedback instances with ${change.consistencyScore} consistency`,
            supportingPatterns: change.supportingPatterns,
            appliedAt: new Date(),
            rollbackData,
            canRollback: true,
          }

          appliedChanges.push(appliedChange)

          logger.info(`Applied character change ${change.id} for agent ${evolutionState.agentId}`, {
            property: change.property,
            oldValue: change.currentValue,
            newValue: change.suggestedValue,
          })
        }

        // Update evolution state
        evolutionState.appliedChanges.push(...appliedChanges)
        evolutionState.totalChangesApplied += changesToApply.length

        // Remove from pending changes
        evolutionState.pendingChanges = evolutionState.pendingChanges.filter(
          (change) => !changeIds.includes(change.id),
        )
      } catch (error) {
        errors.push(`Failed to apply changes: ${error}`)
      }

      return {
        success: errors.length === 0,
        appliedChanges,
        errors,
      }
    } catch (error) {
      logger.error("Failed to apply character changes:", error)
      return {
        success: false,
        appliedChanges: [],
        errors: [`System error: ${error}`],
      }
    }
  }

  /**
   * Rollback a character change with comprehensive validation
   */
  async rollbackCharacterChange(
    agentId: string,
    changeId: string,
    rolledBackBy: string,
    reason?: string,
  ): Promise<{
    success: boolean
    error?: string
    warnings?: string[]
    rollbackDetails?: {
      changeId: string
      property: string
      oldValue: any
      newValue: any
      rolledBackAt: Date
      rolledBackBy: string
      reason?: string
    }
  }> {
    try {
      const evolutionState = this.evolutionStates.get(agentId)
      if (!evolutionState) {
        return {
          success: false,
          error: "No evolution state found for agent",
        }
      }

      const appliedChange = evolutionState.appliedChanges.find((change) => change.id === changeId)
      if (!appliedChange) {
        return {
          success: false,
          error: "Applied change not found",
        }
      }

      // Comprehensive validation
      const validationResult = await this.validateRollbackOperation(
        evolutionState,
        appliedChange,
        rolledBackBy,
      )

      if (!validationResult.isValid) {
        return {
          success: false,
          error: validationResult.error,
          warnings: validationResult.warnings,
        }
      }

      // Perform the rollback with enhanced error handling
      const rollbackResult = await this.performEnhancedRollback(
        evolutionState,
        appliedChange,
        rolledBackBy,
        reason,
      )

      if (!rollbackResult.success) {
        return {
          success: false,
          error: rollbackResult.error,
        }
      }

      // Update rollback tracking
      await this.updateRollbackTracking(evolutionState, appliedChange, rolledBackBy, reason)

      return {
        success: true,
        warnings: validationResult.warnings || [],
        rollbackDetails: {
          changeId: appliedChange.id,
          property: appliedChange.property,
          oldValue: appliedChange.newValue,
          newValue: appliedChange.oldValue,
          rolledBackAt: new Date(),
          rolledBackBy,
          reason,
        },
      }
    } catch (error) {
      logger.error("Failed to rollback character change:", error)
      return {
        success: false,
        error: `System error: ${error}`,
      }
    }
  }

  /**
   * Get or create evolution state for an agent
   */
  private async getOrCreateEvolutionState(
    agentId: string,
    characterId: string,
  ): Promise<CharacterEvolutionState> {
    let evolutionState = this.evolutionStates.get(agentId)

    if (!evolutionState) {
      evolutionState = {
        agentId,
        characterId,
        pendingChanges: [],
        appliedChanges: [],
        feedbackConsistencyThreshold: this.DEFAULT_CONSISTENCY_THRESHOLD,
        timeWindowDays: this.DEFAULT_TIME_WINDOW_DAYS,
        minFeedbackCount: this.DEFAULT_MIN_FEEDBACK_COUNT,
        totalFeedbackProcessed: 0,
        totalChangesApplied: 0,
        lastEvolutionCheck: new Date(),
      }

      this.evolutionStates.set(agentId, evolutionState)
    }

    return evolutionState
  }

  /**
   * Process negative feedback for evolution
   */
  private async processNegativeFeedback(
    evolutionState: CharacterEvolutionState,
    memory: Memory,
    feedback: MemoryFeedback,
    sentimentWeight?: {
      weight: number
      shouldProcessForEvolution: boolean
      priority: "low" | "medium" | "high"
      reasoning: string
    },
  ): Promise<void> {
    logger.debug(`Processing negative feedback for evolution for agent ${evolutionState.agentId}`, {
      feedbackReason:
        feedback.reason?.slice(0, 100) +
        (feedback.reason && feedback.reason.length > 100 ? "..." : ""),
      currentPendingChanges: evolutionState.pendingChanges.length,
      maxPendingChanges: this.MAX_PENDING_CHANGES,
    })

    // IMPROVED APPROACH: First analyze what change this feedback would suggest
    let suggestedChange: any = null
    try {
      suggestedChange = await this.analyzeFeedbackForProperty(memory, feedback)
      if (!suggestedChange) {
        logger.debug(`No property change suggested for feedback, skipping evolution processing`)
        return
      }

      logger.debug(`Feedback suggests change:`, {
        property: suggestedChange.property,
        changeType: suggestedChange.changeType,
        suggestedValue: JSON.stringify(suggestedChange.suggestedValue).slice(0, 100),
        confidence: suggestedChange.confidence,
      })
    } catch (error) {
      logger.error(`Failed to analyze feedback for property change:`, error)
      return
    }

    // Look for existing pending changes that this suggested change would match
    const matchingChanges = evolutionState.pendingChanges.filter((change) => {
      const isMatch = this.isSimilarChange(change, suggestedChange)
      logger.debug(`Checking similarity between existing and new change:`, {
        existingId: change.id.slice(0, 8),
        existingProperty: change.property,
        existingType: change.changeType,
        existingValue: JSON.stringify(change.suggestedValue).slice(0, 80),
        newProperty: suggestedChange.property,
        newType: suggestedChange.changeType,
        newValue: JSON.stringify(suggestedChange.suggestedValue).slice(0, 80),
        isMatch,
      })
      return isMatch
    })

    if (matchingChanges.length > 0) {
      // Reinforce existing pending changes that match this feedback
      logger.info(
        `Reinforcing ${matchingChanges.length} existing pending changes for agent ${evolutionState.agentId}`,
      )

      for (const change of matchingChanges) {
        const oldCount = change.supportingFeedbackCount
        const oldScore = change.consistencyScore

        change.lastReinforced = new Date()
        change.supportingFeedbackCount++

        // Recalculate consistency score
        change.consistencyScore = await this.calculateConsistencyScore(
          evolutionState,
          change.property,
          change.suggestedValue,
        )

        // Merge suggested values if it adds new information
        if (change.changeType === "add" && suggestedChange.changeType === "add") {
          const existingValues = Array.isArray(change.suggestedValue)
            ? change.suggestedValue
            : [change.suggestedValue]
          const newValues = Array.isArray(suggestedChange.suggestedValue)
            ? suggestedChange.suggestedValue
            : [suggestedChange.suggestedValue]

          // Add any new values that aren't already present
          const mergedValues = [...new Set([...existingValues, ...newValues])]
          if (mergedValues.length > existingValues.length) {
            change.suggestedValue = mergedValues
            logger.debug(`Merged new values into existing change:`, {
              oldValues: existingValues,
              newValues: newValues,
              mergedValues: mergedValues,
            })
          }
        }

        // Update confidence if new feedback has higher confidence
        change.confidenceScore = Math.max(change.confidenceScore, suggestedChange.confidence)

        logger.debug(`Reinforced pending change ${change.id}:`, {
          property: change.property,
          supportingFeedbackCount: `${oldCount} -> ${change.supportingFeedbackCount}`,
          consistencyScore: `${oldScore.toFixed(3)} -> ${change.consistencyScore.toFixed(3)}`,
          isReady:
            change.consistencyScore >= evolutionState.feedbackConsistencyThreshold &&
            change.supportingFeedbackCount >= evolutionState.minFeedbackCount,
        })
      }
    } else {
      // Create new pending change if there's room and no similar changes exist
      if (evolutionState.pendingChanges.length < this.MAX_PENDING_CHANGES) {
        logger.debug(
          `Creating new pending change for agent ${evolutionState.agentId} (${evolutionState.pendingChanges.length}/${this.MAX_PENDING_CHANGES} slots used)`,
        )

        try {
          const newChange = await this.createPendingChangeFromAnalysis(
            evolutionState,
            suggestedChange,
          )
          if (newChange) {
            evolutionState.pendingChanges.push(newChange)
            logger.info(`Created new pending change for agent ${evolutionState.agentId}:`, {
              changeId: newChange.id,
              property: newChange.property,
              changeType: newChange.changeType,
              suggestedValue: JSON.stringify(newChange.suggestedValue).slice(0, 100),
              confidence: newChange.confidenceScore,
              consistencyScore: newChange.consistencyScore,
              totalPendingChanges: evolutionState.pendingChanges.length,
            })
          }
        } catch (error) {
          logger.error(`Error creating pending change for agent ${evolutionState.agentId}:`, error)
        }
      } else {
        logger.warn(
          `Cannot create new pending change for agent ${evolutionState.agentId} - at maximum capacity (${this.MAX_PENDING_CHANGES})`,
        )
      }
    }

    // Log current state
    logger.debug(`Negative feedback processing completed for agent ${evolutionState.agentId}:`, {
      totalPendingChanges: evolutionState.pendingChanges.length,
      readyChanges: evolutionState.pendingChanges.filter(
        (change) =>
          change.consistencyScore >= evolutionState.feedbackConsistencyThreshold &&
          change.supportingFeedbackCount >= evolutionState.minFeedbackCount,
      ).length,
      pendingChangesSummary: evolutionState.pendingChanges.map((change) => ({
        id: change.id.slice(0, 8),
        property: change.property,
        consistency: change.consistencyScore.toFixed(3),
        supportCount: change.supportingFeedbackCount,
        ready:
          change.consistencyScore >= evolutionState.feedbackConsistencyThreshold &&
          change.supportingFeedbackCount >= evolutionState.minFeedbackCount,
      })),
    })
  }

  /**
   * Process positive feedback for evolution - reinforces good behavior patterns
   */
  private async processPositiveFeedback(
    evolutionState: CharacterEvolutionState,
    memory: Memory,
    feedback: MemoryFeedback,
    sentimentWeight: {
      weight: number
      shouldProcessForEvolution: boolean
      priority: "low" | "medium" | "high"
      reasoning: string
    },
  ): Promise<void> {
    logger.debug(`Processing positive feedback for evolution for agent ${evolutionState.agentId}`, {
      feedbackReason:
        feedback.reason?.slice(0, 100) +
        (feedback.reason && feedback.reason.length > 100 ? "..." : ""),
      sentimentWeight: sentimentWeight.weight.toFixed(2),
      priority: sentimentWeight.priority,
      reasoning: sentimentWeight.reasoning,
    })

    // For positive feedback, we want to reinforce successful patterns
    // rather than create new pending changes. We do this by:
    // 1. Identifying what made this successful
    // 2. Looking for existing pending changes that might contradict this success
    // 3. Possibly reducing the weight of contradicting pending changes

    try {
      // Simple positive reinforcement for now
      // TODO: Could be enhanced with pattern analysis similar to negative feedback

      logger.info(`Processed positive feedback for agent ${evolutionState.agentId}:`, {
        weight: sentimentWeight.weight,
        priority: sentimentWeight.priority,
        feedbackType: feedback.type,
        score: feedback.score,
      })
    } catch (error) {
      logger.error(`Error processing positive feedback for agent ${evolutionState.agentId}:`, error)
    }

    logger.debug(`Positive feedback processing completed for agent ${evolutionState.agentId}`)
  }

  /**
   * Check if we should trigger evolution analysis
   */
  private async shouldTriggerEvolutionAnalysis(
    evolutionState: CharacterEvolutionState,
  ): Promise<boolean> {
    // Check if enough time has passed since last check
    const timeSinceLastCheck = Date.now() - evolutionState.lastEvolutionCheck.getTime()
    // const minTimeBetweenChecks = 24 * 60 * 60 * 1000 // 24 hours
    const minTimeBetweenChecks = 1 * 60 * 1000 // 1 minutes

    if (timeSinceLastCheck < minTimeBetweenChecks) {
      logger.debug(
        `Not analyzing for evolution for agent ${evolutionState.agentId} because it has been less than ${minTimeBetweenChecks}ms since last check`,
      )
      return false
    }

    // Check if we have enough feedback
    if (evolutionState.totalFeedbackProcessed < evolutionState.minFeedbackCount) {
      logger.debug(
        `Not analyzing for evolution for agent ${evolutionState.agentId} because it has less than ${evolutionState.minFeedbackCount} feedback`,
      )
      return false
    }

    // Check if we have any pending changes that might be ready
    const readyChanges = evolutionState.pendingChanges.filter(
      (change) =>
        change.consistencyScore >= evolutionState.feedbackConsistencyThreshold &&
        change.supportingFeedbackCount >= evolutionState.minFeedbackCount,
    )

    if (readyChanges.length > 0) {
      logger.debug(
        `Analyzing for evolution for agent ${evolutionState.agentId} because it has ${readyChanges.length} ready changes: `,
        readyChanges,
      )
    } else {
      logger.debug(
        `Not analyzing for evolution for agent ${evolutionState.agentId} because it has no ready changes, we have pending changes:`,
        evolutionState.pendingChanges,
      )
    }

    return readyChanges.length > 0
  }

  /**
   * Analyze for evolution using LLM
   */
  private async analyzeForEvolution(evolutionState: CharacterEvolutionState): Promise<void> {
    try {
      logger.info(`Analyzing for evolution for agent ${evolutionState.agentId}`)
      // Get current character data
      const character = await this.getCharacterData(evolutionState.characterId)
      if (!character) {
        logger.warn("Character not found for evolution analysis")
        return
      }

      // Get cluster insights for additional context
      const clusterInsights = await this.clusteringService.getClusterInsights(
        evolutionState.agentId,
      )

      // Build analysis prompt
      const analysisPrompt = this.buildEvolutionAnalysisPrompt(
        evolutionState,
        character,
        clusterInsights,
      )

      // Get LLM analysis
      const analysis = await callLLM<z.infer<typeof evolutionAnalysisSchema>>(analysisPrompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "large",
        maxTokens: 3000,
        maxTimeout: 45000,
        temperature: 0.4,
        zodSchema: evolutionAnalysisSchema,
      })

      if (analysis?.shouldEvolve && analysis.changes.length > 0) {
        // Process suggested changes
        await this.processSuggestedChanges(evolutionState, analysis.changes)
      }

      await this.autoApplyReadyChanges(evolutionState)

      logger.info(`Evolution analysis completed for agent ${evolutionState.agentId}`, {
        shouldEvolve: analysis?.shouldEvolve,
        suggestedChanges: analysis?.changes.length || 0,
      })
    } catch (error) {
      logger.error("Failed to analyze for evolution:", error)
    }
  }

  /**
   * Calculate consistency score for a property change
   */
  private async calculateConsistencyScore(
    evolutionState: CharacterEvolutionState,
    property: string,
    suggestedValue: any,
  ): Promise<number> {
    try {
      // Get recent feedback memories
      const recentMemories = await this.memoryAdapter.searchMemories({
        agentId: evolutionState.agentId,
        createdAfter: new Date(Date.now() - evolutionState.timeWindowDays * 24 * 60 * 60 * 1000),
        limit: 50,
        orderBy: "recency",
      })

      // Count feedback instances related to this property
      const relevantFeedback = []
      for (const memory of recentMemories.memories) {
        if (
          memory.feedback &&
          memory.feedback.reason &&
          (await this.isRelevantToProperty(memory.feedback, property))
        ) {
          relevantFeedback.push(memory)
        }
      }

      if (relevantFeedback.length === 0) {
        return 0
      }

      // Calculate consistency based on feedback alignment
      const alignedFeedback = []
      for (const memory of relevantFeedback) {
        if (await this.isFeedbackAligned(memory.feedback!, property, suggestedValue)) {
          alignedFeedback.push(memory)
        }
      }

      return alignedFeedback.length / relevantFeedback.length
    } catch (error) {
      logger.error("Failed to calculate consistency score:", error)
      return 0
    }
  }

  /**
   * Calculate readiness score for evolution
   */
  private calculateReadinessScore(evolutionState: CharacterEvolutionState): number {
    if (evolutionState.pendingChanges.length === 0) {
      return 0
    }

    const readyChanges = evolutionState.pendingChanges.filter(
      (change) =>
        change.consistencyScore >= evolutionState.feedbackConsistencyThreshold &&
        change.supportingFeedbackCount >= evolutionState.minFeedbackCount,
    )

    return readyChanges.length / evolutionState.pendingChanges.length
  }

  /**
   * Generate recommendations for character evolution
   */
  private async generateRecommendations(
    evolutionState: CharacterEvolutionState,
  ): Promise<string[]> {
    const recommendations: string[] = []

    // Check for ready changes
    const readyChanges = evolutionState.pendingChanges.filter(
      (change) => change.consistencyScore >= evolutionState.feedbackConsistencyThreshold,
    )

    if (readyChanges.length > 0) {
      recommendations.push(`${readyChanges.length} character changes are ready for approval`)
    }

    // Check for stale changes
    const staleChanges = evolutionState.pendingChanges.filter((change) => {
      const daysSinceReinforcement =
        (Date.now() - change.lastReinforced.getTime()) / (24 * 60 * 60 * 1000)
      return daysSinceReinforcement > 14
    })

    if (staleChanges.length > 0) {
      recommendations.push(
        `${staleChanges.length} pending changes may need review (no recent feedback)`,
      )
    }

    // Check feedback volume
    if (evolutionState.totalFeedbackProcessed < evolutionState.minFeedbackCount) {
      recommendations.push(
        `More feedback needed (${evolutionState.totalFeedbackProcessed}/${evolutionState.minFeedbackCount})`,
      )
    }

    return recommendations
  }

  /**
   * Get character data from database
   */
  private async getCharacterData(characterId: string): Promise<any> {
    try {
      const character = await db.query.charactersTable.findFirst({
        where: eq(charactersTable.id, characterId),
      })

      return character
    } catch (error) {
      logger.error("Failed to get character data:", error)
      return null
    }
  }

  /**
   * Build evolution analysis prompt
   */
  private buildEvolutionAnalysisPrompt(
    evolutionState: CharacterEvolutionState,
    character: any,
    clusterInsights: any,
  ): string {
    const pendingChangesText = evolutionState.pendingChanges
      .map(
        (change) =>
          `- ${change.property}: ${change.currentValue} -> ${change.suggestedValue} (consistency: ${change.consistencyScore}, feedback: ${change.supportingFeedbackCount})`,
      )
      .join("\n")

    const strongPatternsText = clusterInsights.strongestPatterns
      .map((pattern: any) => `- ${pattern.pattern} (confidence: ${pattern.confidence})`)
      .join("\n")

    return `You are analyzing whether an AI agent's character should evolve based on consistent user feedback patterns.

<current_character>
Name: ${character.name}
Bio: ${Array.isArray(character.bio) ? character.bio.join(" ") : character.bio}
Style: ${JSON.stringify(character.style)}
Topics: ${character.topics?.join(", ")}
Adjectives: ${character.adjectives?.join(", ")}
</current_character>

<pending_changes>
${pendingChangesText}
</pending_changes>

<feedback_patterns>
${strongPatternsText}
</feedback_patterns>

<thresholds>
Consistency Threshold: ${evolutionState.feedbackConsistencyThreshold}
Min Feedback Count: ${evolutionState.minFeedbackCount}
Total Feedback Processed: ${evolutionState.totalFeedbackProcessed}
</thresholds>

<task>
Analyze whether the character should evolve based on:
1. Consistency of feedback patterns
2. Strength of evidence for changes
3. Alignment with character's core identity
4. Potential impact on user satisfaction

Only recommend changes that:
- Have strong evidence (high consistency scores)
- Are supported by multiple feedback instances
- Won't fundamentally alter the character's core identity
- Are actionable in content generation

For each suggested change, provide:
- The property to change
- Current and suggested values
- Type of change (add, modify, remove)
- Reasoning based on feedback patterns
- Confidence level (0-1)
- Urgency level (low, medium, high)
</task>`
  }

  /**
   * Process suggested changes from LLM analysis
   */
  private async processSuggestedChanges(
    evolutionState: CharacterEvolutionState,
    suggestedChanges: any[],
  ): Promise<void> {
    for (const change of suggestedChanges) {
      // Check if this change already exists in pending changes
      // if 60%+ of the suggestedValues for both overlap, then we should count it as an existing change
      const existingChange = evolutionState.pendingChanges.find((pending) => {
        const pendingSuggestedValues = Array.isArray(pending.suggestedValue)
          ? pending.suggestedValue
          : [pending.suggestedValue]
        const changeSuggestedValues = Array.isArray(change.suggestedValue)
          ? change.suggestedValue
          : [change.suggestedValue]
        const overlap = pendingSuggestedValues.filter((value) =>
          changeSuggestedValues.includes(value),
        )
        return (
          overlap.length / pendingSuggestedValues.length >= 0.6 &&
          pending.property === change.property
        )
      })

      if (existingChange) {
        // Update existing change
        existingChange.confidenceScore = Math.max(existingChange.confidenceScore, change.confidence)
        existingChange.supportingFeedbackCount++
        existingChange.lastReinforced = new Date()
      } else {
        // Create new pending change
        const newChange: PendingCharacterChange = {
          id: crypto.randomUUID(),
          property: change.property,
          currentValue: change.currentValue,
          suggestedValue: change.suggestedValue,
          changeType: change.changeType,
          supportingPatterns: [],
          consistencyScore: 0.8, // High from LLM analysis
          confidenceScore: change.confidence,
          firstSuggested: new Date(),
          lastReinforced: new Date(),
          supportingFeedbackCount: evolutionState.totalFeedbackProcessed,
        }

        evolutionState.pendingChanges.push(newChange)
      }
    }
  }

  /**
   * Perform character update in database
   */

  private async performCharacterUpdate(
    characterId: string,
    changes: PendingCharacterChange | PendingCharacterChange[],
  ): Promise<any> {
    try {
      const changesArray = Array.isArray(changes) ? changes : [changes]
      const isBatch = changesArray.length > 1

      logger.info(
        `Performing ${isBatch ? "batch" : "single"} character update for character ${characterId}`,
        {
          changeCount: changesArray.length,
        },
      )

      const character = await db.query.charactersTable.findFirst({
        where: eq(charactersTable.id, characterId),
      })

      if (!character) {
        throw new Error("Character not found")
      }

      // Store rollback data for all changes
      const rollbackData = changesArray.map((change) => ({
        property: change.property,
        originalValue: (character as any)[change.property],
      }))

      // Build update object by applying all changes
      let updateData: any = {}

      for (const change of changesArray) {
        switch (change.changeType) {
          case "add":
            if (Array.isArray((character as any)[change.property])) {
              updateData[change.property] = [
                ...(updateData[change.property] || (character as any)[change.property]),
                ...(Array.isArray(change.suggestedValue)
                  ? change.suggestedValue
                  : [change.suggestedValue]),
              ]
            } else {
              updateData[change.property] = change.suggestedValue
            }
            break

          case "modify":
            updateData[change.property] = change.suggestedValue
            break

          case "remove":
            if (Array.isArray((character as any)[change.property])) {
              const valuesToRemove = Array.isArray(change.suggestedValue)
                ? change.suggestedValue
                : [change.suggestedValue]
              updateData[change.property] = (
                updateData[change.property] || (character as any)[change.property]
              ).filter((item: any) => !valuesToRemove.includes(item))
            } else {
              updateData[change.property] = null
            }
            break
        }
      }

      // Create the updated character data
      const newCharacterData = {
        ...character,
        ...updateData,
        id: undefined,
      }

      // Generate user-friendly summaries for all changes
      const changeSummaries = await this.generateChangeSummaries(
        character,
        newCharacterData,
        changesArray,
      )

      // Insert a new character and point the new one to the old one, also update the agent to use the new one
      const [newCharacter] = await db
        .insert(charactersTable)
        .values({
          ...newCharacterData,
          previousId: character.id,
          feedbackApplied: changeSummaries ? changeSummaries : [],
        })
        .returning()

      await db
        .update(agentsTable)
        .set({ characterId: newCharacter.id })
        .where(eq(agentsTable.characterId, character.id))

      logger.info(
        `Generated ${changeSummaries.length} change summaries for ${isBatch ? "batch" : "single"} character update`,
        {
          characterId,
          changeCount: changesArray.length,
          summaries: changeSummaries,
        },
      )

      return isBatch ? rollbackData : rollbackData[0]
    } catch (error) {
      logger.error("Failed to perform character update:", error)
      throw error
    }
  }

  private async validateRollbackOperation(
    evolutionState: CharacterEvolutionState,
    appliedChange: AppliedCharacterChange,
    rolledBackBy: string,
  ): Promise<{
    isValid: boolean
    error?: string
    warnings?: string[]
    conflicts?: string[]
  }> {
    const warnings: string[] = []
    const conflicts: string[] = []
    const config = CONFIG.characterEvolution.rollback

    // === ELIGIBILITY CHECKS ===

    // Check if change can still be rolled back
    if (!appliedChange.canRollback) {
      return {
        isValid: false,
        error: "Change has already been rolled back or is no longer eligible for rollback",
      }
    }

    // Check time window eligibility
    const hoursSinceApplied = (Date.now() - appliedChange.appliedAt.getTime()) / (1000 * 60 * 60)
    if (hoursSinceApplied > config.rollbackTimeWindowHours) {
      return {
        isValid: false,
        error: `Rollback window expired. Changes can only be rolled back within ${config.rollbackTimeWindowHours} hours of application`,
      }
    }

    // Check maximum rollbacks per character
    const existingRollbacks = evolutionState.appliedChanges.filter(
      (change) => !change.canRollback && change.id !== appliedChange.id,
    ).length

    if (existingRollbacks >= config.maxRollbacksPerCharacter) {
      return {
        isValid: false,
        error: `Maximum rollback limit reached (${config.maxRollbacksPerCharacter} per character)`,
      }
    }

    // === CONFLICT CHECKS ===

    // Check if any newer changes depend on this change
    const newerChanges = evolutionState.appliedChanges.filter(
      (change) => change.appliedAt > appliedChange.appliedAt && change.canRollback,
    )

    for (const newerChange of newerChanges) {
      // Check for property conflicts
      if (newerChange.property === appliedChange.property) {
        conflicts.push(
          `Newer change to ${newerChange.property} applied at ${newerChange.appliedAt.toISOString()}`,
        )
      }

      // Check for value dependencies
      if (this.hasValueDependency(appliedChange, newerChange)) {
        conflicts.push(`Change to ${newerChange.property} depends on the rollback target`)
      }
    }

    // Check for schema validation conflicts
    const schemaConflicts = await this.checkSchemaConflicts(evolutionState, appliedChange)
    conflicts.push(...schemaConflicts)

    // === WARNINGS ===

    // Add warning if approaching time limit
    if (hoursSinceApplied > config.rollbackTimeWindowHours * 0.8) {
      warnings.push("Rollback window expires soon. Consider applying soon.")
    }

    // Add warning if approaching rollback limit
    if (existingRollbacks >= config.maxRollbacksPerCharacter * 0.8) {
      warnings.push("Approaching maximum rollback limit for this character.")
    }

    // Add warning if there are conflicts but they might be resolvable
    if (conflicts.length > 0 && conflicts.length <= 2) {
      warnings.push("Some conflicts detected. Review carefully before proceeding.")
    }

    // === FINAL VALIDATION ===

    const hasBlockingConflicts = conflicts.length > 0

    if (hasBlockingConflicts) {
      return {
        isValid: false,
        error: `Cannot rollback due to conflicts: ${conflicts.join(", ")}`,
        warnings: warnings.length > 0 ? warnings : undefined,
        conflicts,
      }
    }

    return {
      isValid: true,
      warnings: warnings.length > 0 ? warnings : undefined,
      conflicts: [], // No blocking conflicts
    }
  }
  /**
   * Check if one change depends on another
   */
  private hasValueDependency(
    targetChange: AppliedCharacterChange,
    newerChange: AppliedCharacterChange,
  ): boolean {
    // Simple dependency check - could be enhanced

    // Check if newer change references old value from target change
    const newerOldValue = JSON.stringify(newerChange.oldValue)
    const targetNewValue = JSON.stringify(targetChange.newValue)

    if (newerOldValue.includes(targetNewValue) || targetNewValue.includes(newerOldValue)) {
      return true
    }

    // Check for style dependencies
    if (targetChange.property === "style" && newerChange.property === "adjectives") {
      return true // Style changes might affect adjective choices
    }

    if (targetChange.property === "topics" && newerChange.property === "postExamples") {
      return true // Topic changes might affect example validity
    }

    return false
  }

  /**
   * Check for character schema validation conflicts
   */
  private async checkSchemaConflicts(
    evolutionState: CharacterEvolutionState,
    targetChange: AppliedCharacterChange,
  ): Promise<string[]> {
    const conflicts: string[] = []

    try {
      // Get current character
      const character = await this.getCharacterData(evolutionState.characterId)
      if (!character) {
        conflicts.push("Character not found - cannot validate schema")
        return conflicts
      }

      // Simulate the rollback to check validity
      const simulatedCharacter = { ...character }
      simulatedCharacter[targetChange.property] = targetChange.oldValue

      // Validate required fields
      if (!simulatedCharacter.name || typeof simulatedCharacter.name !== "string") {
        conflicts.push("Rollback would result in invalid character name")
      }

      // Validate array fields
      const arrayFields = [
        "bio",
        "lore",
        "adjectives",
        "knowledge",
        "postExamples",
        "topics",
        "feedbackApplied",
      ]
      for (const field of arrayFields) {
        if (targetChange.property === field) {
          const value = simulatedCharacter[field]
          if (value !== null && value !== undefined && !Array.isArray(value)) {
            conflicts.push(`Rollback would result in invalid ${field} (must be array)`)
          }
        }
      }

      // Validate style object structure
      if (targetChange.property === "style") {
        const style = simulatedCharacter.style
        if (style && typeof style === "object") {
          const requiredStyleFields = ["all", "chat", "post"]
          for (const field of requiredStyleFields) {
            if (!(field in style) || !Array.isArray(style[field])) {
              conflicts.push(`Rollback would result in invalid style.${field} (must be array)`)
            }
          }
        } else if (style !== null && style !== undefined) {
          conflicts.push("Rollback would result in invalid style object")
        }
      }
    } catch (error) {
      logger.error("Failed to check schema conflicts:", error)
      conflicts.push("Schema validation failed")
    }

    return conflicts
  }

  /**
   * Perform enhanced rollback with better error handling and validation
   */
  private async performEnhancedRollback(
    evolutionState: CharacterEvolutionState,
    appliedChange: AppliedCharacterChange,
    rolledBackBy: string,
    reason?: string,
  ): Promise<{
    success: boolean
    error?: string
  }> {
    try {
      // Get current character to validate state
      const currentCharacter = await this.getCharacterData(evolutionState.characterId)
      if (!currentCharacter) {
        return {
          success: false,
          error: "Character not found",
        }
      }

      // Verify the change can be rolled back based on current state
      const currentValue = currentCharacter[appliedChange.property]
      const expectedValue = appliedChange.newValue

      // Check if the current value matches what we expect (indicating no conflicts)
      if (JSON.stringify(currentValue) !== JSON.stringify(expectedValue)) {
        logger.warn("Current character value doesn't match expected value for rollback", {
          property: appliedChange.property,
          currentValue: JSON.stringify(currentValue).slice(0, 100),
          expectedValue: JSON.stringify(expectedValue).slice(0, 100),
        })
        // Continue anyway but log the discrepancy
      }

      // Create new character with rollback applied
      const rollbackCharacterData = {
        ...currentCharacter,
        [appliedChange.property]: appliedChange.oldValue,
        previousId: currentCharacter.id,
      }

      // Create rollback summary
      const rollbackSummary = `Rolled back: ${appliedChange.reason}${reason ? ` - Reason: ${reason}` : ""}`
      const existingFeedback = currentCharacter.feedbackApplied || []
      const updatedFeedbackApplied = [...existingFeedback, rollbackSummary]

      // Insert new character version
      const [newCharacter] = await db
        .insert(charactersTable)
        .values({
          ...rollbackCharacterData,
          feedbackApplied: updatedFeedbackApplied,
        })
        .returning()

      // Update agent to use the new character
      await db
        .update(agentsTable)
        .set({ characterId: newCharacter.id })
        .where(eq(agentsTable.characterId, currentCharacter.id))

      // Mark the change as rolled back
      appliedChange.canRollback = false

      logger.info(`Successfully rolled back character change ${appliedChange.id}`, {
        property: appliedChange.property,
        rolledBackBy,
        reason,
        oldCharacterId: currentCharacter.id,
        newCharacterId: newCharacter.id,
      })

      return {
        success: true,
      }
    } catch (error) {
      logger.error("Failed to perform enhanced rollback:", error)
      return {
        success: false,
        error: `Rollback failed: ${error}`,
      }
    }
  }

  /**
   * Update rollback tracking and metadata
   */
  private async updateRollbackTracking(
    evolutionState: CharacterEvolutionState,
    appliedChange: AppliedCharacterChange,
    rolledBackBy: string,
    reason?: string,
  ): Promise<void> {
    try {
      // Add rollback metadata to the change
      const rollbackMetadata = {
        rolledBackAt: new Date(),
        rolledBackBy,
        reason,
      }

      // Update the applied change with rollback information
      Object.assign(appliedChange, rollbackMetadata)

      // Increment rollback statistics
      evolutionState.totalChangesApplied = Math.max(0, evolutionState.totalChangesApplied - 1)

      logger.info("Updated rollback tracking", {
        changeId: appliedChange.id,
        property: appliedChange.property,
        rolledBackBy,
        reason,
      })
    } catch (error) {
      logger.error("Failed to update rollback tracking:", error)
      // Non-critical error, don't throw
    }
  }

  /**
   * Generate user-friendly summaries of character changes
   */
  private async generateChangeSummaries(
    oldCharacter: any,
    newCharacter: any,
    appliedChanges: PendingCharacterChange[],
  ): Promise<string[]> {
    try {
      // Build a description of what changed
      const changesDescription = appliedChanges
        .map((change) => {
          const oldValue = Array.isArray(change.currentValue)
            ? change.currentValue.join(", ")
            : JSON.stringify(change.currentValue)
          const newValue = Array.isArray(change.suggestedValue)
            ? change.suggestedValue.join(", ")
            : JSON.stringify(change.suggestedValue)

          return `${change.property}: ${change.changeType} - from "${oldValue}" to "${newValue}"`
        })
        .join("\n")

      const prompt = `You are generating user-friendly summaries of changes made to an AI character's personality and behavior.

<character_before>
Name: ${oldCharacter.name}
Bio: ${Array.isArray(oldCharacter.bio) ? oldCharacter.bio.join(" ") : oldCharacter.bio}
Style: ${JSON.stringify(oldCharacter.style)}
Topics: ${oldCharacter.topics?.join(", ")}
Adjectives: ${oldCharacter.adjectives?.join(", ")}
</character_before>

<character_after>
Name: ${newCharacter.name}
${newCharacter.bio ? `Bio: ${Array.isArray(newCharacter.bio) ? newCharacter.bio.join(" ") : newCharacter.bio}` : ""}
${newCharacter.style ? `Style: ${JSON.stringify(newCharacter.style)}` : ""}
${newCharacter.topics && newCharacter.topics.length > 0 && Array.isArray(newCharacter.topics) ? `Topics: ${newCharacter.topics?.join(", ")}` : newCharacter.topics || ""}
${newCharacter.adjectives ? `Adjectives: ${newCharacter.adjectives?.join(", ")}` : ""}
</character_after>

<technical_changes>
${changesDescription}
</technical_changes>

<task>
Generate 1-5 user-friendly, one-sentence summaries that explain what changed about the character's behavior or personality. 

Requirements:
- Each summary should be 1 sentence maximum
- Use simple, non-technical language
- Focus on behavioral changes users would notice
- Examples: "Be more professional when replying", "Avoid using hashtags in posts", "Be more humorous in conversations"
- Do NOT mention technical property names or data structures
- Focus on the user-facing impact of the changes

Return only the summaries as an array of strings.
</task>`

      const response = await callLLM<z.infer<typeof changeSummariesSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "small",
        maxTokens: 500,
        temperature: 0.3,
        zodSchema: changeSummariesSchema,
      })

      return response?.summaries || ["Character updated based on feedback"]
    } catch (error) {
      logger.error("Failed to generate change summaries:", error)
      return ["Character updated based on feedback"]
    }
  }

  /**
   * Helper methods for feedback analysis
   */

  private async analyzeFeedbackForProperty(memory: Memory, feedback: MemoryFeedback): Promise<any> {
    try {
      // Enhanced LLM analysis instead of simple keyword matching
      const feedbackText = feedback.reason || ""

      if (!feedbackText.trim()) {
        logger.debug("No feedback text provided for property analysis")
        return null
      }

      // Get context from memory if available
      const memoryContext = memory
        ? {
            actionType: memory.metadata?.actionType,
            platform: memory.metadata?.platform,
            content: memory.content.text,
            originalContent: memory.metadata?.postContent || memory.content.metadata?.postContent,
            thought: memory.metadata?.thought,
            selectedTopic: memory.metadata?.selectedTopic,
            selectedAdjective: memory.metadata?.selectedAdjective,
            characterName: memory.metadata?.characterName,
          }
        : null

      const prompt = `You are analyzing user feedback about an AI agent's behavior to determine what character properties should be changed.

${
  memoryContext
    ? `<context>
Action Type: ${memoryContext.actionType || "unknown"}
Platform: ${memoryContext.platform || "unknown"}
Character: ${memoryContext.characterName || "unknown"}
Content: "${memoryContext.originalContent || memoryContext.content || "unknown"}"
${memoryContext.thought ? `Agent's Thought Process: "${memoryContext.thought}"` : ""}
${memoryContext.selectedTopic ? `Selected Topic: ${memoryContext.selectedTopic}` : ""}
${memoryContext.selectedAdjective ? `Selected Adjective: ${memoryContext.selectedAdjective}` : ""}
</context>`
    : ""
}

<feedback>
"${feedbackText}"
</feedback>

<character_properties>
Available properties to modify:
- bio: Array of strings describing the character's background and expertise
- lore: Array of strings with character backstory and context
- topics: Array of topics the character should discuss (e.g., ["AI", "technology", "web3"])
- adjectives: Array of tone/style adjectives (e.g., ["professional", "casual", "enthusiastic"])
- style.all: General style guidelines for all content
- style.post: Specific guidelines for posts
- style.chat: Specific guidelines for conversations
- postExamples: Array of example posts that represent the character's voice
- knowledge: Array of facts and information the character should know
</character_properties>

<task>
Analyze this feedback and determine what specific character property should be changed. Consider:

1. Does the feedback suggest adding new topics? (modify "topics" array)
2. Does it suggest changing communication style? (modify "style" object)
3. Does it suggest adding knowledge or context? (modify "knowledge" or "lore")
4. Does it suggest changing personality traits? (modify "adjectives")
5. Does it suggest changing background/expertise? (modify "bio")

Be specific and actionable. If the feedback is about content topics, suggest adding to topics array. If about tone/style, suggest style modifications.

If the feedback is too vague or doesn't suggest a clear character change, return null.

Examples:
- "Always mention web3 when discussing technology" → add "web3" and "cryptocurrency" to topics
- "Be more professional" → add "professional" to adjectives, modify style  
- "You should know more about AI safety" → add AI safety knowledge to knowledge array
- "Don't use hashtags" → modify style.post to avoid hashtags

IMPORTANT: For topics, prefer "add" over "modify" unless explicitly told to replace existing topics.
For topics, use changeType "add" to add new topics to existing ones.
For style guidelines, use changeType "modify" to change behavior.
For adjectives, use changeType "add" to add new personality traits.

Respond with only valid JSON:
{
  "property": "topics|style|bio|lore|adjectives|knowledge|postExamples",
  "currentValue": <current value or best guess>,
  "suggestedValue": <new value to add/modify>,
  "changeType": "add|modify|remove",
  "confidence": 0.0-1.0,
  "reasoning": "explanation of why this change addresses the feedback"
}

Or respond with null if no clear character change is suggested.`

      const propertyAnalysisSchema = z
        .object({
          property: z.enum([
            "topics",
            "style",
            "bio",
            "lore",
            "adjectives",
            "knowledge",
            "postExamples",
          ]),
          currentValue: z.array(z.string()),
          suggestedValue: z.array(z.string()),
          changeType: z.enum(["add", "modify", "remove"]),
          confidence: z.number().min(0).max(1),
          reasoning: z.string(),
        })
        .nullable()

      const response = await callLLM<z.infer<typeof propertyAnalysisSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "large",
        maxTokens: 1000,
        temperature: 0.3,
        zodSchema: propertyAnalysisSchema,
      })

      if (!response) {
        logger.debug(
          `No clear character change suggested for feedback: "${feedbackText.slice(0, 100)}..."`,
        )
        return null
      }

      logger.info(`Analyzed feedback for property change:`, {
        feedback: feedbackText.slice(0, 100) + (feedbackText.length > 100 ? "..." : ""),
        property: response.property,
        changeType: response.changeType,
        confidence: response.confidence,
        reasoning:
          response.reasoning.slice(0, 150) + (response.reasoning.length > 150 ? "..." : ""),
      })

      return response
    } catch (error) {
      logger.error("Failed to analyze feedback for property:", error)

      // Fallback to simple keyword analysis for critical feedback
      const feedbackText = feedback.reason?.toLowerCase() || ""

      // Extended keyword patterns for common feedback
      if (
        feedbackText.includes("web3") ||
        feedbackText.includes("crypto") ||
        feedbackText.includes("blockchain")
      ) {
        return {
          property: "topics",
          currentValue: [],
          suggestedValue: ["web3", "cryptocurrency", "blockchain"],
          changeType: "add",
          confidence: 0.8,
          reasoning: "User wants more web3/crypto content based on keyword detection",
        }
      }

      if (feedbackText.includes("hashtag") || feedbackText.includes("#")) {
        return {
          property: "style",
          currentValue: { post: [] },
          suggestedValue: { post: ["avoid hashtags"] },
          changeType: "modify",
          confidence: 0.7,
          reasoning: "User wants to avoid hashtags based on keyword detection",
        }
      }

      if (feedbackText.includes("formal") || feedbackText.includes("professional")) {
        return {
          property: "style",
          currentValue: { all: [] },
          suggestedValue: { all: ["use formal tone"] },
          changeType: "modify",
          confidence: 0.8,
          reasoning: "User wants more formal/professional tone based on keyword detection",
        }
      }

      return null
    }
  }

  private async isRelevantToProperty(feedback: MemoryFeedback, property: string): Promise<boolean> {
    const feedbackText = feedback.reason?.toLowerCase() || ""

    if (!feedbackText.trim()) {
      return false
    }

    try {
      // Define property-specific reference texts for semantic comparison
      const propertyDescriptions: Record<string, string[]> = {
        style: [
          "communication tone and manner",
          "writing style and voice",
          "formal or casual language",
          "professional or conversational approach",
        ],
        topics: [
          "subject matter and themes",
          "discussion topics and content areas",
          "areas of focus and expertise",
          "conversation subjects and domains",
        ],
        bio: [
          "background information and expertise",
          "personal history and credentials",
          "professional experience and qualifications",
        ],
        lore: [
          "character backstory and context",
          "historical background and narrative",
          "personal stories and experiences",
        ],
        adjectives: [
          "personality traits and characteristics",
          "behavioral qualities and attributes",
          "tone and manner descriptors",
        ],
        knowledge: [
          "factual information and expertise",
          "domain knowledge and understanding",
          "learned information and insights",
        ],
      }

      const descriptions = propertyDescriptions[property] || []
      if (descriptions.length === 0) {
        // Fallback to basic keyword matching for unknown properties
        return feedbackText.includes(property.toLowerCase())
      }

      // Check semantic similarity with any of the property descriptions
      const threshold = CONFIG.characterEvolution.similarity.propertyRelevanceThreshold

      for (const description of descriptions) {
        if (await this.isSemanticallySimilar(feedbackText, description, threshold)) {
          logger.debug(`Feedback relevant to property ${property}:`, {
            feedbackText: feedbackText.slice(0, 100) + (feedbackText.length > 100 ? "..." : ""),
            matchedDescription: description,
            property,
          })
          return true
        }
      }

      return false
    } catch (error) {
      logger.error(
        "Failed to check property relevance with embeddings, falling back to keywords:",
        error,
      )

      // Fallback to basic keyword matching
      switch (property) {
        case "style":
          return (
            feedbackText.includes("tone") ||
            feedbackText.includes("style") ||
            feedbackText.includes("formal") ||
            feedbackText.includes("casual")
          )
        case "topics":
          return (
            feedbackText.includes("topic") ||
            feedbackText.includes("subject") ||
            feedbackText.includes("topics") ||
            feedbackText.includes("subjects")
          )
        default:
          return feedbackText.includes(property.toLowerCase())
      }
    }
  }

  private async isFeedbackAligned(
    feedback: MemoryFeedback,
    property: string,
    suggestedValue: any,
  ): Promise<boolean> {
    // Simple alignment check - could be more sophisticated
    const feedbackText = feedback.reason?.toLowerCase() || ""
    const suggestedText = JSON.stringify(suggestedValue).toLowerCase()

    return (
      feedbackText.includes(suggestedText) ||
      (await this.isSemanticallySimilar(feedbackText, suggestedText))
    )
  }

  private async autoApplyReadyChanges(evolutionState: CharacterEvolutionState): Promise<void> {
    try {
      // Find changes that meet the criteria for automatic application
      const readyChanges = evolutionState.pendingChanges.filter(
        (change) =>
          change.consistencyScore >= evolutionState.feedbackConsistencyThreshold &&
          change.supportingFeedbackCount >= evolutionState.minFeedbackCount &&
          change.confidenceScore >= CONFIG.characterEvolution.autoApply.minConfidenceScore,
      )

      if (readyChanges.length === 0) {
        logger.debug(`No changes ready for auto-application for agent ${evolutionState.agentId}`)
        return
      }

      logger.info(
        `Auto-applying ${readyChanges.length} ready changes for agent ${evolutionState.agentId}`,
        {
          changes: readyChanges.map((c) => ({
            id: c.id.slice(0, 8),
            property: c.property,
            changeType: c.changeType,
            consistency: c.consistencyScore.toFixed(3),
            feedbackCount: c.supportingFeedbackCount,
            confidence: c.confidenceScore.toFixed(3),
          })),
        },
      )

      // Apply the changes
      const result = await this.applyCharacterChanges(
        evolutionState.agentId,
        readyChanges.map((c) => c.id),
        "system-auto-apply",
      )

      if (result.success) {
        logger.info(
          `Successfully auto-applied ${result.appliedChanges.length} changes for agent ${evolutionState.agentId}`,
        )
      } else {
        logger.error(
          `Failed to auto-apply changes for agent ${evolutionState.agentId}:`,
          result.errors,
        )
      }
    } catch (error) {
      logger.error(`Error during auto-application for agent ${evolutionState.agentId}:`, error)
    }
  }

  /**
   * Check if a new suggested change is similar to an existing one.
   * This is a heuristic to determine if a new feedback instance supports an existing pending change.
   */
  private isSimilarChange(
    existingChange: PendingCharacterChange,
    newSuggestedChange: any,
  ): boolean {
    // Must have same property and change type
    if (existingChange.property !== newSuggestedChange.property) {
      return false
    }

    // Different change types are not similar
    if (existingChange.changeType !== newSuggestedChange.changeType) {
      return false
    }

    const existingValues = Array.isArray(existingChange.suggestedValue)
      ? existingChange.suggestedValue
      : [existingChange.suggestedValue]
    const newValues = Array.isArray(newSuggestedChange.suggestedValue)
      ? newSuggestedChange.suggestedValue
      : [newSuggestedChange.suggestedValue]

    if (existingChange.changeType === "modify") {
      // For modify, check if there's significant overlap (60%+)
      const overlap = newValues.filter((val: string | number | boolean) =>
        existingValues.includes(val),
      )
      return overlap.length / Math.max(existingValues.length, newValues.length) >= 0.6
    } else if (existingChange.changeType === "add") {
      // For add, check if at least 60% of new values overlap with existing
      const overlap = newValues.filter((val: string | number | boolean) =>
        existingValues.includes(val),
      )
      return overlap.length / newValues.length >= 0.6
    } else if (existingChange.changeType === "remove") {
      // For remove, check if targeting similar values
      const overlap = newValues.filter((val: string | number | boolean) =>
        existingValues.includes(val),
      )
      return overlap.length / newValues.length >= 0.6
    }

    return false
  }

  /**
   * Create a new pending change from an analysis result.
   */
  private async createPendingChangeFromAnalysis(
    evolutionState: CharacterEvolutionState,
    analysisResult: any,
  ): Promise<PendingCharacterChange | null> {
    try {
      logger.debug(
        `Creating new pending change from analysis result for agent ${evolutionState.agentId}`,
      )

      const newChange: PendingCharacterChange = {
        id: crypto.randomUUID(),
        property: analysisResult.property,
        currentValue: analysisResult.currentValue,
        suggestedValue: analysisResult.suggestedValue,
        changeType: analysisResult.changeType,
        supportingPatterns: [],
        consistencyScore: 0.0, // Will be calculated below
        confidenceScore: analysisResult.confidence,
        firstSuggested: new Date(),
        lastReinforced: new Date(),
        supportingFeedbackCount: 1,
      }

      // Calculate initial consistency score
      const baseConsistency = Math.min(analysisResult.confidence * 0.5, 0.4) // Max 40% for first instance

      try {
        const calculatedConsistency = await this.calculateConsistencyScore(
          evolutionState,
          newChange.property,
          newChange.suggestedValue,
        )

        // Use higher of calculated or base consistency
        newChange.consistencyScore = Math.max(baseConsistency, calculatedConsistency)

        logger.debug(`Consistency score calculation:`, {
          baseConsistency: baseConsistency.toFixed(3),
          calculatedConsistency: calculatedConsistency.toFixed(3),
          finalConsistency: newChange.consistencyScore.toFixed(3),
        })
      } catch (error) {
        logger.warn(`Failed to calculate consistency score, using base:`, error)
        newChange.consistencyScore = baseConsistency
      }

      logger.info(`Successfully created pending change from analysis:`, {
        changeId: newChange.id,
        property: newChange.property,
        changeType: newChange.changeType,
        confidence: newChange.confidenceScore,
        consistencyScore: newChange.consistencyScore,
        isReady:
          newChange.consistencyScore >= evolutionState.feedbackConsistencyThreshold &&
          newChange.supportingFeedbackCount >= evolutionState.minFeedbackCount,
        thresholds: {
          consistencyRequired: evolutionState.feedbackConsistencyThreshold,
          feedbackCountRequired: evolutionState.minFeedbackCount,
        },
      })

      return newChange
    } catch (error) {
      logger.error("Failed to create pending change from analysis:", error)
      return null
    }
  }
}
