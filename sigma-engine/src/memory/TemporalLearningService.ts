import { MemoryAdapter } from "./MemoryAdapter"
import { TemporalDecayEngine, FeedbackLearningEngine } from "./temporal"
import { MemoryClusteringService } from "./clustering"
import { CharacterEvolutionService } from "./character-evolution"
import { ContextWeightingService } from "./context-weighting"
import { ContextAwareMemoryService } from "./ContextAwareMemoryService"
import { CONFIG } from "../config"
import logger from "@squib/logger"
import { Memory } from "./types"
import callLLM from "@squib/llm"
import { z } from "zod"
import { ANTHROPIC_KEY } from "../index"
import { applyImmediateCharacterUpdates } from "./utils"
import { AgentManager } from "../core/AgentManager"
import { charactersTable, InferSelectModel } from "@squib/db"

const shouldApplyImmediateInstructionsSchema = z.object({
  shouldApply: z.boolean(),
  reasoning: z.string(),
})

export const immediateFeedbackAnalysisSchema = z.array(
  z.object({
    targetProperty: z
      .enum(["style_all", "style_chat", "style_post", "topics", "knowledge", "lore", "bio"])
      .optional(),
    remove: z.array(z.string()).optional(),
    add: z.array(z.string()).optional(),
    confidence: z.number().min(0).max(1),
    reasoning: z.string(),
  }),
)

const feedbackAnalysisSchema = z.object({
  sentiment: z.enum(["positive", "negative", "neutral"]),
  confidence: z.number().min(0).max(1),
  specificIssues: z.array(z.string()).optional(),
  suggestions: z.array(z.string()).optional(),
  severity: z.enum(["low", "medium", "high"]).optional(),
  category: z
    .enum([
      "content_quality",
      "style_tone",
      "appropriateness",
      "relevance",
      "timing",
      "format",
      "other",
    ])
    .optional(),
  reasoning: z.string(),
})

export class TemporalLearningService {
  private memoryAdapter: MemoryAdapter
  private temporalEngine: TemporalDecayEngine
  private feedbackEngine: FeedbackLearningEngine
  private agentManager: AgentManager
  private clusteringService: MemoryClusteringService
  private evolutionService: CharacterEvolutionService
  private contextWeightingService: ContextWeightingService
  private contextAwareMemoryService: ContextAwareMemoryService
  private maintenanceInterval: NodeJS.Timeout | null = null
  private isRunning: boolean = false

  constructor(agentManager: AgentManager) {
    this.memoryAdapter = new MemoryAdapter()
    this.agentManager = agentManager

    // Initialize temporal engine with config-based decay settings
    this.temporalEngine = new TemporalDecayEngine({
      halfLife: CONFIG.memory.decay.interaction, // Default to interaction decay
      minImportance: CONFIG.memory.minImportance,
      accessBoost: CONFIG.memory.accessBoost.baseBoost,
      maxAccessBoost: CONFIG.memory.accessBoost.maxBoost,
      feedbackMultiplier: CONFIG.memory.feedbackMultiplier.base,
    })

    this.feedbackEngine = new FeedbackLearningEngine()

    // Initialize new services
    this.clusteringService = new MemoryClusteringService(this.memoryAdapter)
    this.evolutionService = new CharacterEvolutionService(
      this.memoryAdapter,
      this.clusteringService,
    )
    this.contextWeightingService = new ContextWeightingService(this.memoryAdapter)
    this.contextAwareMemoryService = new ContextAwareMemoryService(this)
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
      characterId?: string // Added for character evolution
    },
  ): Promise<void> {
    try {
      const memory = await this.memoryAdapter.getMemory(memoryId, agentId)
      if (!memory) {
        logger.warn(`Memory ${memoryId} not found for feedback processing`)
        return
      }

      let immediateChangesApplied = false
      if (feedback.type === "user_feedback" && feedback.feedbackText) {
        logger.debug("Analyzing rejection feedback for immediate instructions")

        const shouldAnalyze = await this.checkIfShouldApplyImmediateInstructions(
          feedback.feedbackText,
          memory,
        )
        logger.debug("Will do immediate instruction: ", shouldAnalyze.shouldApply)

        if (shouldAnalyze.shouldApply) {
          const immediateAnalysis = await this.analyzeForImmediateInstructions(
            feedback.feedbackText,
            memory,
          )

          const updateResult = await applyImmediateCharacterUpdates(
            agentId,
            immediateAnalysis.instructions,
          )

          if (updateResult.success && updateResult.appliedChanges.length > 0) {
            immediateChangesApplied = true
            logger.info(`Applied ${updateResult.appliedChanges.length} immediate changes:`, {
              changes: updateResult.appliedChanges,
            })

            // Update memory with immediate changes applied
            await this.memoryAdapter.updateMemory(memoryId, agentId, {
              metadata: {
                ...memory.metadata,
                immediateChangesApplied: true,
                immediateChanges: updateResult.appliedChanges,
              },
            })

            // Early return - don't process through character evolution
            logger.info(
              "Feedback processed as immediate changes, restarting agent. skipping character evolution",
            )

            // restart the agent
            await this.agentManager.restartAgent(agentId)

            return
          } else if (updateResult.error) {
            logger.error("Failed to apply immediate changes:", updateResult.error)
          }
        } else {
          logger.debug(
            "No immediate instructions found in rejection feedback, proceeding with normal evolution",
          )
        }
      }

      let importanceAdjustment = 0
      let feedbackScore = 0
      let feedbackType: "helpful" | "irrelevant" | "excellent" | "inaccurate" | "outdated" =
        "helpful"
      let sentimentAnalysis: Awaited<ReturnType<typeof this.analyzeFeedbackSentiment>> | undefined

      switch (feedback.type) {
        case "approval":
          importanceAdjustment = CONFIG.actionFeedback.approvalBoost
          feedbackScore = CONFIG.memory.feedbackMultiplier.approval
          feedbackType = "helpful"
          logger.debug(`Applied approval feedback: importance +${importanceAdjustment}`)
          break

        case "rejection":
          importanceAdjustment = CONFIG.actionFeedback.rejectionPenalty
          feedbackScore = CONFIG.memory.feedbackMultiplier.rejection
          feedbackType = "irrelevant"
          logger.debug(`Applied rejection feedback: importance ${importanceAdjustment}`)
          break

        case "user_feedback":
          if (feedback.feedbackText) {
            logger.debug(
              `Analyzing user feedback text: "${feedback.feedbackText.slice(0, 100)}${feedback.feedbackText.length > 100 ? "..." : ""}"`,
            )
            sentimentAnalysis = await this.analyzeFeedbackSentiment(feedback.feedbackText, memory)
            importanceAdjustment = CONFIG.actionFeedback.feedbackImpact[sentimentAnalysis.sentiment]
            feedbackScore =
              feedback.score ||
              (sentimentAnalysis.sentiment === "positive"
                ? 0.5
                : sentimentAnalysis.sentiment === "negative"
                  ? -0.5
                  : 0)
            feedbackType = this.mapSentimentToFeedbackType(sentimentAnalysis.sentiment)

            // Apply confidence-based adjustment - lower confidence reduces impact
            const originalAdjustment = importanceAdjustment
            importanceAdjustment *= sentimentAnalysis.confidence
            logger.debug(
              `Confidence-adjusted importance: ${originalAdjustment} * ${sentimentAnalysis.confidence} = ${importanceAdjustment}`,
            )

            // Apply severity-based adjustment for negative feedback
            if (sentimentAnalysis.sentiment === "negative" && sentimentAnalysis.severity) {
              const severityMultiplier = {
                low: 0.7,
                medium: 1.0,
                high: 1.3,
              }[sentimentAnalysis.severity]
              const severityAdjustment = importanceAdjustment
              importanceAdjustment *= severityMultiplier
              logger.debug(
                `Severity-adjusted importance: ${severityAdjustment} * ${severityMultiplier} = ${importanceAdjustment}`,
              )
            }

            logger.info(`Sentiment analysis completed:`, {
              sentiment: sentimentAnalysis.sentiment,
              confidence: sentimentAnalysis.confidence,
              severity: sentimentAnalysis.severity,
              category: sentimentAnalysis.category,
              specificIssues: sentimentAnalysis.specificIssues?.length || 0,
              suggestions: sentimentAnalysis.suggestions?.length || 0,
            })
          } else {
            logger.warn(`User feedback provided without text, using default neutral handling`)
          }
          break
      }

      // Calculate new importance
      const oldImportance = memory.importance
      const newImportance = Math.max(
        CONFIG.memory.minImportance,
        Math.min(5.0, memory.importance + importanceAdjustment),
      )

      logger.debug(
        `Memory importance update: ${oldImportance} -> ${newImportance} (adjustment: ${importanceAdjustment})`,
      )

      // Create feedback object
      const feedbackObj = {
        score: feedbackScore,
        type: feedbackType,
        reason: feedback.feedbackText || `${feedback.type} feedback`,
        userId: feedback.userId,
        timestamp: new Date(),
        // Store additional analysis if available
        ...(feedback.type === "user_feedback" &&
          feedback.feedbackText &&
          typeof sentimentAnalysis !== "undefined" && {
            analysis: {
              sentiment: sentimentAnalysis.sentiment,
              confidence: sentimentAnalysis.confidence,
              specificIssues: sentimentAnalysis.specificIssues,
              suggestions: sentimentAnalysis.suggestions,
              severity: sentimentAnalysis.severity,
              category: sentimentAnalysis.category,
              reasoning: sentimentAnalysis.reasoning,
            },
          }),
      }

      // Update memory with feedback
      await this.memoryAdapter.updateMemory(memoryId, agentId, {
        importance: newImportance,
        feedback: feedbackObj,
      })

      logger.debug(`Memory ${memoryId} updated with feedback`)

      // NEW: Process feedback for clustering
      try {
        await this.clusteringService.processMemoryForClustering(memory, feedbackObj)
        logger.debug(`Processed memory ${memoryId} for clustering`)
      } catch (clusteringError) {
        logger.error(`Failed to process memory ${memoryId} for clustering:`, clusteringError)
        // Don't fail the whole feedback process if clustering fails
      }

      // NEW: Process feedback for character evolution if characterId is provided
      if (feedback.characterId && !immediateChangesApplied) {
        try {
          await this.evolutionService.processFeedbackForEvolution(
            memory,
            feedbackObj,
            agentId,
            feedback.characterId,
          )
          logger.info(`Processed feedback for character evolution`, {
            memoryId,
            agentId,
            characterId: feedback.characterId,
            feedbackType: feedback.type,
            sentiment: sentimentAnalysis?.sentiment,
          })
        } catch (evolutionError) {
          logger.error(`Failed to process feedback for character evolution:`, evolutionError)
          // Don't fail the whole feedback process if evolution fails
        }
      } else if (immediateChangesApplied) {
        logger.info(`Immediate changes applied, skipping character evolution`)
      } else {
        logger.warn(
          `No characterId provided for feedback processing - character evolution skipped`,
          {
            memoryId,
            agentId,
            feedbackType: feedback.type,
          },
        )
      }

      logger.debug(`Successfully processed ${feedback.type} feedback for memory ${memoryId}`, {
        oldImportance: oldImportance,
        newImportance,
        feedbackScore,
        feedbackType,
        hasEvolution: !!feedback.characterId && !immediateChangesApplied,
        hasClustering: true,
        immediateChangesApplied,
      })
    } catch (error) {
      logger.error(`Failed to process feedback for memory ${memoryId}:`, error)
      throw error
    }
  }

  private async checkIfShouldApplyImmediateInstructions(
    feedbackText: string,
    memory?: Memory,
  ): Promise<{
    shouldApply: boolean
    reasoning: string
  }> {
    try {
      const memoryContext = memory
        ? {
            actionType: memory.metadata?.actionType,
            platform: memory.metadata?.platform,
            content: memory.content.text,
            originalContent: memory.metadata?.postContent,
            thought: memory.metadata?.thought,
            selectedTopic: memory.metadata?.selectedTopic,
            selectedAdjective: memory.metadata?.selectedAdjective,
            characterName: memory.metadata?.characterName,
          }
        : null
      const prompt = `You are analyzing user feedback to determine if it contains clear, immediate instructions about style or topics that should be directly applied to an AI character.

${
  memoryContext
    ? `<context>
Action Type: ${memoryContext.actionType || "unknown"}
Platform: ${memoryContext.platform || "unknown"}
Character: ${memoryContext.characterName || "unknown"}
Content: "${memoryContext.originalContent || memoryContext.content || "unknown"}"
${memoryContext.thought ? `${memoryContext.characterName || "Agent"}'s Thought Process: "${memoryContext.thought}"` : ""}
${memoryContext.selectedTopic ? `Selected Topic: ${memoryContext.selectedTopic}` : ""}
${memoryContext.selectedAdjective ? `Selected Adjective: ${memoryContext.selectedAdjective}` : ""}
</context>`
    : ""
}

<feedback>
"${feedbackText}"
</feedback>

<task>
    Analyze this feedback to determine if it contains clear, immediate instructions about style or topics that should be directly applied to an AI character.
If it does, return true. If it does not, return false.
If you are not sure, return false.

IMPORTANT: The shouldApply field must be a boolean value (true or false), not a string.

Provide a short reasoning for your decision.
</task>`

      const response = await callLLM<z.infer<typeof shouldApplyImmediateInstructionsSchema>>(
        prompt,
        {
          apiKey: ANTHROPIC_KEY,
          provider: "anthropic",
          modelSize: "small", // Use small model as requested
          maxTokens: 1500,
          temperature: 0.2, // Low temperature for precise analysis
          zodSchema: shouldApplyImmediateInstructionsSchema,
        },
      )

      if (!response) {
        logger.warn("Failed to analyze feedback for immediate instructions, falling back to none")
        return {
          shouldApply: false,
          reasoning: "LLM analysis failed",
        }
      }
      return {
        shouldApply: response.shouldApply,
        reasoning: response.reasoning,
      }
    } catch (error) {
      logger.error("Error in immediate feedback analysis:", error)
      return {
        shouldApply: false,
        reasoning: "Analysis failed due to error",
      }
    }
  }

  /**
   * NEW: Analyze feedback for immediate style/topic instructions
   */
  private async analyzeForImmediateInstructions(
    feedbackText: string,
    currentCharacter: Partial<InferSelectModel<typeof charactersTable>>,
    memory?: Memory,
  ): Promise<{
    instructions: z.infer<typeof immediateFeedbackAnalysisSchema>
  }> {
    try {
      // Get context from memory if available
      const memoryContext = memory
        ? {
            actionType: memory.metadata?.actionType,
            platform: memory.metadata?.platform,
            content: memory.content.text,
            originalContent: memory.metadata?.postContent,
            thought: memory.metadata?.thought,
            selectedTopic: memory.metadata?.selectedTopic,
            selectedAdjective: memory.metadata?.selectedAdjective,
            characterName: memory.metadata?.characterName,
          }
        : null

      const prompt = `You are analyzing user feedback to determine changes that should be made to an AI character.

${
  memoryContext
    ? `<context>
Action Type: ${memoryContext.actionType || "unknown"}
Platform: ${memoryContext.platform || "unknown"}
Character Name: ${memoryContext.characterName || "unknown"}
Content: "${memoryContext.originalContent || memoryContext.content || "unknown"}"
${memoryContext.thought ? `${memoryContext.characterName || "Agent"}'s Thought Process: "${memoryContext.thought}"` : ""}
${memoryContext.selectedTopic ? `Selected Topic: ${memoryContext.selectedTopic}` : ""}
${memoryContext.selectedAdjective ? `Selected Adjective: ${memoryContext.selectedAdjective}` : ""}
</context>`
    : ""
}

<feedback>
"${feedbackText}"
</feedback>

<task>

<current_character>
<style_all>
${currentCharacter.style?.all.join(", ")}
</style_all>
<style_chat>
${currentCharacter.style?.chat.join(", ")}
</style_chat>
<style_post>
${currentCharacter.style?.post.join(", ")}
</style_post>
<topics>
${currentCharacter.topics?.join(", ")}
</topics>
<knowledge>
${currentCharacter.knowledge?.join(", ")}
</knowledge>  
<lore>
${currentCharacter.lore?.join(", ")}
</lore>
<bio>
${currentCharacter.bio?.join(", ")}
</bio>
</current_character>

Analyze this feedback ONLY for clear, immediate instructions about:

1. STYLE instructions (how the character should communicate):
   - Format: "Don't use hashtags", "Use more emojis", "Be more professional", "Don't use caps"
   - Target context: all communications, chat only, or posts only
   - Action: add new rule, remove existing behavior, or both and and remove to replace items

2. TOPICS instructions (what the character should talk about):
   - Format: "Don't talk about farming", "Talk about C++", "Never mention politics", "Focus on AI"
   - Action: add new topic or remove existing topic or both and and remove to replace items
   
3. KNOWLEDGE instructions (what the character should know):
   - Format: "The iPhone 14 pro only has three cameras" - in response to a post about the iPhone 14 pro.
   - Action: add new knowledge or remove existing knowledge or both and and remove to replace items
   
4. LORE instructions (what the characters backstory is):
   - Format: "Talk more about how you were a software engineer in college", "Don't mention you were a farmer"
   - Action: add new lore or remove existing lore or both and and remove to replace items
  
5. BIO instructions (what the character should say about themselves):
   - Format: "You did not go to college at MIT" - in response to a post about you going to MIT. "You are a software engineer" - in response to a post about you working at a grocery store.
   - Action: add new bio or remove existing bio or both and and remove to replace items

CRITICAL: Only identify instructions that are:
- Clear and specific (not vague suggestions)
- Immediately actionable (can be directly applied to character config)
- About concrete behavior changes (not general feedback)

Examples of IMMEDIATE instructions:
- "Don't use hashtags in posts" → Style instruction
- "Never talk about politics" → Topic instruction  
- "Use more emojis" → Style instruction
- "Don't mention farming" → Topic instruction
- "Be more professional in all communications" → Style instruction

Examples of NOT immediate instructions:
- "This post was bad" → General feedback, not immediate
- "Try to be better" → Too vague
- "I don't like this" → Not actionable
- "Make it more interesting" → Too subjective

For each clear instruction found, provide:
- The exact instruction text
- Target context (all/chat/post for style, N/A for topics)
- Action type (add/remove/replace)
- Confidence level (0-1)

If no clear immediate instructions are found, set hasImmediateInstruction to false.
</task>`

      const response = await callLLM<z.infer<typeof immediateFeedbackAnalysisSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "large",
        maxTokens: 3000,
        temperature: 0.2, // Low temperature for precise analysis
        zodSchema: immediateFeedbackAnalysisSchema,
      })

      if (!response) {
        logger.warn("Failed to analyze feedback for immediate instructions, falling back to none")
        return {
          instructions: [],
        }
      }

      logger.debug("Immediate feedback analysis completed with instructions: ", response.length)

      return {
        instructions: response,
      }
    } catch (error) {
      logger.error("Error in immediate feedback analysis:", error)
      return {
        instructions: [],
      }
    }
  }

  /**
   * Analyze feedback text sentiment using LLM
   */
  private async analyzeFeedbackSentiment(
    feedbackText: string,
    memory?: Memory,
  ): Promise<{
    sentiment: "positive" | "negative" | "neutral"
    confidence: number
    specificIssues?: string[]
    suggestions?: string[]
    severity?: "low" | "medium" | "high"
    category?: string
    reasoning: string
  }> {
    try {
      // Get context from memory if available
      const memoryContext = memory
        ? {
            actionType: memory.metadata?.actionType,
            platform: memory.metadata?.platform,
            content: memory.content.text,
            originalContent: memory.metadata?.postContent,
            thought: memory.metadata?.thought,
            selectedTopic: memory.metadata?.selectedTopic,
            selectedAdjective: memory.metadata?.selectedAdjective,
            characterName: memory.metadata?.characterName,
          }
        : null

      const prompt = `You are analyzing user feedback about an AI agent's social media action. Your job is to determine the sentiment, identify specific issues, and provide actionable insights.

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

<task>
Analyze this feedback and provide:
1. Overall sentiment (positive, negative, neutral)
2. Confidence level (0-1)
3. Specific issues mentioned (if any)
4. Constructive suggestions (if any)
5. Severity of the feedback (low, medium, high)
6. Category of feedback (content_quality, style_tone, appropriateness, relevance, timing, format, other)
7. Reasoning for your analysis

Consider:
- Explicit positive/negative language
- Constructive criticism vs destructive criticism
- Specific actionable feedback vs general complaints
- Context of the original action if available
- Tone and intent of the user
</task>`

      const response = await callLLM<z.infer<typeof feedbackAnalysisSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "small", // Use small model for cost efficiency
        maxTokens: 1000,
        temperature: 0.3, // Lower temperature for more consistent analysis
        zodSchema: feedbackAnalysisSchema,
      })

      if (!response) {
        logger.warn("Failed to analyze feedback sentiment with LLM, falling back to neutral")
        return {
          sentiment: "neutral",
          confidence: 0.5,
          reasoning: "LLM analysis failed, defaulting to neutral sentiment",
        }
      }

      logger.debug("LLM feedback analysis completed:", {
        sentiment: response.sentiment,
        confidence: response.confidence,
        category: response.category,
        specificIssues: response.specificIssues?.length || 0,
        suggestions: response.suggestions?.length || 0,
      })

      return {
        sentiment: response.sentiment,
        confidence: response.confidence,
        specificIssues: response.specificIssues,
        suggestions: response.suggestions,
        severity: response.severity,
        category: response.category,
        reasoning: response.reasoning,
      }
    } catch (error) {
      logger.error("Error in LLM feedback analysis:", error)

      // Fallback to simple keyword analysis if LLM fails
      const fallbackSentiment = this.fallbackSentimentAnalysis(feedbackText)
      return {
        sentiment: fallbackSentiment,
        confidence: 0.3,
        reasoning: "LLM analysis failed, used fallback keyword analysis",
      }
    }
  }

  /**
   * Fallback sentiment analysis using keywords (original method as backup)
   */
  private fallbackSentimentAnalysis(feedbackText: string): "positive" | "negative" | "neutral" {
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
      "do not",
      "avoid",
      "don't",
      "never",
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

  /**
   * Get clustering service for external use
   */
  getClusteringService(): MemoryClusteringService {
    return this.clusteringService
  }

  /**
   * Get evolution service for external use
   */
  getEvolutionService(): CharacterEvolutionService {
    return this.evolutionService
  }

  /**
   * Get context weighting service for external use
   */
  getContextWeightingService(): ContextWeightingService {
    return this.contextWeightingService
  }

  /**
   * Get memory adapter for external use
   */
  getMemoryAdapter(): MemoryAdapter {
    return this.memoryAdapter
  }

  /**
   * Get context aware memory service for external use
   */
  getContextAwareMemoryService(): ContextAwareMemoryService {
    return this.contextAwareMemoryService
  }

  /**
   * Get enhanced memory insights including clustering and evolution data
   */
  async getEnhancedMemoryInsights(agentId: string): Promise<{
    basicInsights: any
    clusteringInsights: any
    evolutionInsights: any
    recommendedActions: string[]
  }> {
    try {
      // Get basic memory insights
      const basicInsights = await this.memoryAdapter.getMemoryInsights(agentId)

      // Get clustering insights
      const clusteringInsights = await this.clusteringService.getClusterInsights(agentId)

      // Get evolution insights
      const evolutionInsights = await this.evolutionService.getEvolutionInsights(agentId)

      // Generate recommended actions
      const recommendedActions = this.generateRecommendedActions(
        basicInsights,
        clusteringInsights,
        evolutionInsights,
      )

      return {
        basicInsights,
        clusteringInsights,
        evolutionInsights,
        recommendedActions,
      }
    } catch (error) {
      logger.error("Failed to get enhanced memory insights:", error)
      return {
        basicInsights: null,
        clusteringInsights: null,
        evolutionInsights: null,
        recommendedActions: ["Error retrieving insights"],
      }
    }
  }

  /**
   * Get context-aware memories for content generation
   */
  async getContextAwareMemories(
    agentId: string,
    context: {
      platform: string
      actionType: string
      topic?: string
      adjective?: string
      query?: string
    },
    options: {
      limit?: number
      includeRules?: boolean
      includeStructuredContext?: boolean
    } = {},
  ): Promise<{
    memories: Memory[]
    applicableRules: any[]
    structuredContext?: any
    weightingInsights: any
  }> {
    try {
      // Get context-weighted memories
      const { memories, weightingInsights } =
        await this.contextWeightingService.getContextWeightedMemories(agentId, context, {
          limit: options.limit,
        })

      // Get applicable rules from clustering
      const applicableRules = options.includeRules
        ? await this.clusteringService.getApplicableRules(agentId, context)
        : []

      // Build structured context for LLM prompts
      const structuredContext = options.includeStructuredContext
        ? this.contextWeightingService.buildStructuredContext(memories, context)
        : undefined

      return {
        memories,
        applicableRules,
        structuredContext,
        weightingInsights,
      }
    } catch (error) {
      logger.error("Failed to get context-aware memories:", error)
      return {
        memories: [],
        applicableRules: [],
        structuredContext: undefined,
        weightingInsights: null,
      }
    }
  }

  /**
   * Generate recommended actions based on insights
   */
  private generateRecommendedActions(
    basicInsights: any,
    clusteringInsights: any,
    evolutionInsights: any,
  ): string[] {
    const actions: string[] = []

    // Basic memory recommendations
    if (basicInsights?.metrics?.totalMemories < 10) {
      actions.push("Agent needs more interaction data to improve performance")
    }

    if (basicInsights?.metrics?.avgImportance < 0.5) {
      actions.push("Memory importance scores are low - consider adjusting feedback thresholds")
    }

    // Clustering recommendations
    if (clusteringInsights?.totalClusters === 0) {
      actions.push("No memory clusters formed yet - feedback needed for pattern recognition")
    } else if (clusteringInsights?.consistencyScore < 0.6) {
      actions.push("Feedback patterns are inconsistent - consider providing more specific feedback")
    }

    if (clusteringInsights?.mostEffectiveRules?.length > 0) {
      actions.push(
        `${clusteringInsights.mostEffectiveRules.length} effective rules generated from feedback patterns`,
      )
    }

    // Evolution recommendations
    if (evolutionInsights?.readinessScore > 0.7) {
      actions.push("Character evolution ready - pending changes available for approval")
    }

    if (evolutionInsights?.pendingChanges?.length > 5) {
      actions.push(
        "Many pending character changes - consider reviewing and approving relevant ones",
      )
    }

    if (evolutionInsights?.totalFeedbackProcessed < 10) {
      actions.push("More feedback needed for character evolution analysis")
    }

    return actions.length > 0 ? actions : ["System is operating normally"]
  }
}