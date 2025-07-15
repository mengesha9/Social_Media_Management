import { MemoryAdapter } from "./MemoryAdapter"
import { MemoryClusteringService } from "./clustering"
import {
  Memory,
  CharacterEvolutionState,
  PendingCharacterChange,
  AppliedCharacterChange,
  FeedbackPattern,
} from "./types"
import { agentsTable, MemoryFeedback } from "@squib/db"
import { charactersTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import callLLM from "@squib/llm"
import { z } from "zod"
import { ANTHROPIC_KEY } from "../index"
import { CONFIG } from "../config"

// Schema for character evolution analysis
const evolutionAnalysisSchema = z.object({
  shouldEvolve: z.boolean(),
  changes: z.array(
    z.object({
      property: z.string(),
      currentValue: z.any(),
      suggestedValue: z.any(),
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

  // Default thresholds
  private readonly DEFAULT_CONSISTENCY_THRESHOLD = 0.8
  private readonly DEFAULT_TIME_WINDOW_DAYS = 30
  private readonly DEFAULT_MIN_FEEDBACK_COUNT = 5
  private readonly MAX_PENDING_CHANGES = 10

  constructor(memoryAdapter: MemoryAdapter, clusteringService: MemoryClusteringService) {
    this.memoryAdapter = memoryAdapter
    this.clusteringService = clusteringService
  }

  /**
   * Process feedback for character evolution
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

      // Update feedback statistics
      evolutionState.totalFeedbackProcessed++
      evolutionState.lastEvolutionCheck = new Date()

      // Only process negative feedback for evolution
      if (feedback.score && feedback.score < 0) {
        await this.processNegativeFeedback(evolutionState, memory, feedback)
      }

      // Check if we should trigger evolution analysis
      const shouldAnalyze = await this.shouldTriggerEvolutionAnalysis(evolutionState)

      if (shouldAnalyze) {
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

        // Use batch update if multiple changes, otherwise use single change update
        if (changesToApply.length > 1) {
          rollbackData = await this.performBatchCharacterUpdate(
            evolutionState.characterId,
            changesToApply,
          )
        } else {
          rollbackData = await this.performCharacterUpdate(
            evolutionState.characterId,
            changesToApply[0],
          )
        }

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
   * Rollback a character change
   */
  async rollbackCharacterChange(
    agentId: string,
    changeId: string,
    rolledBackBy: string,
  ): Promise<{
    success: boolean
    error?: string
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

      if (!appliedChange.canRollback) {
        return {
          success: false,
          error: "Change cannot be rolled back",
        }
      }

      // Rollback the change
      await this.performRollback(evolutionState, appliedChange, rolledBackBy)

      return {
        success: true,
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
  ): Promise<void> {
    // Look for existing pending changes that this feedback might support
    const relevantChanges = evolutionState.pendingChanges.filter((change) =>
      this.isRelevantFeedback(change, memory, feedback),
    )

    if (relevantChanges.length > 0) {
      // Reinforce existing pending changes
      for (const change of relevantChanges) {
        change.lastReinforced = new Date()
        change.supportingFeedbackCount++

        // Recalculate consistency score
        change.consistencyScore = await this.calculateConsistencyScore(
          evolutionState,
          change.property,
          change.suggestedValue,
        )
      }
    } else {
      // Create new pending change if there's room
      if (evolutionState.pendingChanges.length < this.MAX_PENDING_CHANGES) {
        const newChange = await this.createPendingChange(evolutionState, memory, feedback)
        if (newChange) {
          evolutionState.pendingChanges.push(newChange)
        }
      }
    }
  }

  /**
   * Check if we should trigger evolution analysis
   */
  private async shouldTriggerEvolutionAnalysis(
    evolutionState: CharacterEvolutionState,
  ): Promise<boolean> {
    // Check if enough time has passed since last check
    const timeSinceLastCheck = Date.now() - evolutionState.lastEvolutionCheck.getTime()
    const minTimeBetweenChecks = 24 * 60 * 60 * 1000 // 24 hours

    if (timeSinceLastCheck < minTimeBetweenChecks) {
      return false
    }

    // Check if we have enough feedback
    if (evolutionState.totalFeedbackProcessed < evolutionState.minFeedbackCount) {
      return false
    }

    // Check if we have any pending changes that might be ready
    const readyChanges = evolutionState.pendingChanges.filter(
      (change) =>
        change.consistencyScore >= evolutionState.feedbackConsistencyThreshold &&
        change.supportingFeedbackCount >= evolutionState.minFeedbackCount,
    )

    return readyChanges.length > 0
  }

  /**
   * Analyze for evolution using LLM
   */
  private async analyzeForEvolution(evolutionState: CharacterEvolutionState): Promise<void> {
    try {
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
        temperature: 0.4,
        zodSchema: evolutionAnalysisSchema,
      })

      if (analysis?.shouldEvolve && analysis.changes.length > 0) {
        // Process suggested changes
        await this.processSuggestedChanges(evolutionState, analysis.changes)
      }

      logger.info(`Evolution analysis completed for agent ${evolutionState.agentId}`, {
        shouldEvolve: analysis?.shouldEvolve,
        suggestedChanges: analysis?.changes.length || 0,
      })
    } catch (error) {
      logger.error("Failed to analyze for evolution:", error)
    }
  }

  /**
   * Check if feedback is relevant to a pending change
   */
  private isRelevantFeedback(
    change: PendingCharacterChange,
    memory: Memory,
    feedback: MemoryFeedback,
  ): boolean {
    // Check if the feedback relates to the same type of issue
    if (feedback.reason && change.property) {
      const feedbackLower = feedback.reason.toLowerCase()
      const propertyLower = change.property.toLowerCase()

      // Simple relevance check - could be more sophisticated
      return (
        feedbackLower.includes(propertyLower) ||
        this.isSemanticallySimilar(feedbackLower, propertyLower)
      )
    }

    return false
  }

  /**
   * Create a new pending change from feedback
   */
  private async createPendingChange(
    evolutionState: CharacterEvolutionState,
    memory: Memory,
    feedback: MemoryFeedback,
  ): Promise<PendingCharacterChange | null> {
    try {
      // Analyze feedback to determine what property should change
      const propertyAnalysis = await this.analyzeFeedbackForProperty(memory, feedback)

      if (!propertyAnalysis) {
        return null
      }

      const newChange: PendingCharacterChange = {
        id: crypto.randomUUID(),
        property: propertyAnalysis.property,
        currentValue: propertyAnalysis.currentValue,
        suggestedValue: propertyAnalysis.suggestedValue,
        changeType: propertyAnalysis.changeType,
        supportingPatterns: [],
        consistencyScore: 0.1, // Start low, will be calculated
        confidenceScore: propertyAnalysis.confidence,
        firstSuggested: new Date(),
        lastReinforced: new Date(),
        supportingFeedbackCount: 1,
      }

      // Calculate initial consistency score
      newChange.consistencyScore = await this.calculateConsistencyScore(
        evolutionState,
        newChange.property,
        newChange.suggestedValue,
      )

      return newChange
    } catch (error) {
      logger.error("Failed to create pending change:", error)
      return null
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
      const relevantFeedback = recentMemories.memories.filter(
        (memory) =>
          memory.feedback &&
          memory.feedback.reason &&
          this.isRelevantToProperty(memory.feedback, property),
      )

      if (relevantFeedback.length === 0) {
        return 0
      }

      // Calculate consistency based on feedback alignment
      const alignedFeedback = relevantFeedback.filter((memory) =>
        this.isFeedbackAligned(memory.feedback!, property, suggestedValue),
      )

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
      const existingChange = evolutionState.pendingChanges.find(
        (pending) =>
          pending.property === change.property &&
          JSON.stringify(pending.suggestedValue) === JSON.stringify(change.suggestedValue),
      )

      if (existingChange) {
        // Update existing change
        existingChange.confidenceScore = Math.max(existingChange.confidenceScore, change.confidence)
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
   * Perform batch character update for multiple changes
   */
  private async performBatchCharacterUpdate(
    characterId: string,
    changes: PendingCharacterChange[],
  ): Promise<any> {
    try {
      const character = await db.query.charactersTable.findFirst({
        where: eq(charactersTable.id, characterId),
      })

      if (!character) {
        throw new Error("Character not found")
      }

      // Store rollback data for all changes
      const rollbackData = changes.map((change) => ({
        property: change.property,
        originalValue: (character as any)[change.property],
      }))

      // Build update object by applying all changes
      let updateData: any = {}

      for (const change of changes) {
        switch (change.changeType) {
          case "add":
            if (Array.isArray((character as any)[change.property])) {
              updateData[change.property] = [
                ...(updateData[change.property] || (character as any)[change.property]),
                change.suggestedValue,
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
              updateData[change.property] = (
                updateData[change.property] || (character as any)[change.property]
              ).filter((item: any) => item !== change.suggestedValue)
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
      }

      // Generate user-friendly summaries for all changes
      const changeSummaries = await this.generateChangeSummaries(
        character,
        newCharacterData,
        changes,
      )

      // Combine existing feedback with new summaries
      const existingFeedback = character.feedbackApplied || []
      const updatedFeedbackApplied = [...existingFeedback, ...changeSummaries]

      // Insert a new character and point the new one to the old one, also update the agent to use the new one
      const [newCharacter] = await db
        .insert(charactersTable)
        .values({
          ...newCharacterData,
          previousId: character.id,
          feedbackApplied: updatedFeedbackApplied,
        })
        .returning()

      await db
        .update(agentsTable)
        .set({ characterId: newCharacter.id })
        .where(eq(agentsTable.characterId, character.id))

      logger.info(
        `Generated ${changeSummaries.length} change summaries for batch character update`,
        {
          characterId,
          changeCount: changes.length,
          summaries: changeSummaries,
        },
      )

      return rollbackData
    } catch (error) {
      logger.error("Failed to perform batch character update:", error)
      throw error
    }
  }

  /**
   * Perform character update in database
   */
  private async performCharacterUpdate(
    characterId: string,
    change: PendingCharacterChange,
  ): Promise<any> {
    try {
      const character = await db.query.charactersTable.findFirst({
        where: eq(charactersTable.id, characterId),
      })

      if (!character) {
        throw new Error("Character not found")
      }

      // Store rollback data
      const rollbackData = {
        property: change.property,
        originalValue: (character as any)[change.property],
      }

      // Build update object
      const updateData: any = {}

      switch (change.changeType) {
        case "add":
          if (Array.isArray((character as any)[change.property])) {
            updateData[change.property] = [
              ...(character as any)[change.property],
              change.suggestedValue,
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
            updateData[change.property] = (character as any)[change.property].filter(
              (item: any) => item !== change.suggestedValue,
            )
          } else {
            updateData[change.property] = null
          }
          break
      }

      // Create the updated character data
      const newCharacterData = {
        ...character,
        ...updateData,
      }

      // Generate user-friendly summaries of the changes
      const changeSummaries = await this.generateChangeSummaries(character, newCharacterData, [
        change,
      ])

      // Combine existing feedback with new summaries
      const existingFeedback = character.feedbackApplied || []
      const updatedFeedbackApplied = [...existingFeedback, ...changeSummaries]

      // Insert a new character and point the new one to the old one, also update the agent to use the new one
      const [newCharacter] = await db
        .insert(charactersTable)
        .values({
          ...newCharacterData,
          previousId: character.id,
          feedbackApplied: updatedFeedbackApplied,
        })
        .returning()

      await db
        .update(agentsTable)
        .set({ characterId: newCharacter.id })
        .where(eq(agentsTable.characterId, character.id))

      logger.info(`Generated ${changeSummaries.length} change summaries for character update`, {
        characterId,
        summaries: changeSummaries,
      })

      return rollbackData
    } catch (error) {
      logger.error("Failed to perform character update:", error)
      throw error
    }
  }

  /**
   * Perform rollback of applied change
   */
  private async performRollback(
    evolutionState: CharacterEvolutionState,
    appliedChange: AppliedCharacterChange,
    rolledBackBy: string,
  ): Promise<void> {
    try {
      // Restore original value
      const updateData: any = {}
      updateData[appliedChange.property] = appliedChange.rollbackData.originalValue

      await db
        .update(charactersTable)
        .set(updateData)
        .where(eq(charactersTable.id, evolutionState.characterId))

      // Mark as rolled back
      appliedChange.canRollback = false

      logger.info(`Rolled back character change ${appliedChange.id}`, {
        property: appliedChange.property,
        rolledBackBy,
      })
    } catch (error) {
      logger.error("Failed to perform rollback:", error)
      throw error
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
Bio: ${Array.isArray(newCharacter.bio) ? newCharacter.bio.join(" ") : newCharacter.bio}
Style: ${JSON.stringify(newCharacter.style)}
Topics: ${newCharacter.topics?.join(", ")}
Adjectives: ${newCharacter.adjectives?.join(", ")}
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
        modelSize: "large",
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
  private isSemanticallySimilar(text1: string, text2: string): boolean {
    // Simple similarity check - could be enhanced with embeddings
    const words1 = text1.split(" ")
    const words2 = text2.split(" ")

    const commonWords = words1.filter((word) => words2.includes(word))
    return commonWords.length > 0
  }

  private async analyzeFeedbackForProperty(memory: Memory, feedback: MemoryFeedback): Promise<any> {
    // Simple analysis - could be enhanced with LLM
    const feedbackText = feedback.reason?.toLowerCase() || ""

    if (feedbackText.includes("hashtag") || feedbackText.includes("#")) {
      return {
        property: "style",
        currentValue: { post: [] },
        suggestedValue: { post: ["avoid hashtags"] },
        changeType: "modify",
        confidence: 0.7,
      }
    }

    if (feedbackText.includes("formal") || feedbackText.includes("professional")) {
      return {
        property: "style",
        currentValue: { all: [] },
        suggestedValue: { all: ["use formal tone"] },
        changeType: "modify",
        confidence: 0.8,
      }
    }

    return null
  }

  private isRelevantToProperty(feedback: MemoryFeedback, property: string): boolean {
    const feedbackText = feedback.reason?.toLowerCase() || ""

    switch (property) {
      case "style":
        return (
          feedbackText.includes("tone") ||
          feedbackText.includes("style") ||
          feedbackText.includes("formal") ||
          feedbackText.includes("casual")
        )
      case "topics":
        return feedbackText.includes("topic") || feedbackText.includes("subject")
      default:
        return false
    }
  }

  private isFeedbackAligned(
    feedback: MemoryFeedback,
    property: string,
    suggestedValue: any,
  ): boolean {
    // Simple alignment check - could be more sophisticated
    const feedbackText = feedback.reason?.toLowerCase() || ""
    const suggestedText = JSON.stringify(suggestedValue).toLowerCase()

    return (
      feedbackText.includes(suggestedText) ||
      this.isSemanticallySimilar(feedbackText, suggestedText)
    )
  }
}
