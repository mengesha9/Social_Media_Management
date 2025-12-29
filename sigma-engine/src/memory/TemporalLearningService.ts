import { agentsTable, charactersTable, db, eq, InferSelectModel } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { z } from "zod"
import { CONFIG } from "../config"
import { AgentManager } from "../core/AgentManager"
import { ANTHROPIC_KEY } from "../index"
import { ContextAwareMemoryService } from "./ContextAwareMemoryService"
import { MemoryAdapter } from "./MemoryAdapter"
import { Memory } from "./types"
import { applyImmediateCharacterUpdates } from "./utils"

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

const FEEDBACK_STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "about",
  "this",
  "that",
  "your",
  "you",
  "please",
  "dont",
  "don't",
  "stop",
  "talking",
  "posting",
  "posts",
  "post",
  "content",
  "should",
  "really",
  "more",
  "less",
  "need",
  "would",
  "could",
  "just",
  "make",
  "into",
  "like",
  "very",
  "also",
  "keep",
  "focus",
  "topic",
  "topics",
  "please",
  "avoid",
  "maybe",
  "stop",
  "talk",
  "about",
  "the",
  "that",
  "they",
  "them",
  "their",
  "ours",
  "ourselves",
])

function extractFeedbackKeywords(feedbackText: string): string[] {
  const phrases = Array.from(feedbackText.match(/"([^"]+)"/g) || [])
    .map((match) => match.replace(/^"|"$/g, "").trim().toLowerCase())
    .filter((phrase) => phrase.length > 2)

  const normalized = feedbackText.toLowerCase().replace(/[^a-z0-9\s]/g, " ")
  const words = normalized
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !FEEDBACK_STOP_WORDS.has(word))

  const keywordSet = new Set<string>()
  for (const phrase of phrases) {
    keywordSet.add(phrase)
  }
  for (const word of words) {
    keywordSet.add(word)
  }

  return Array.from(keywordSet).slice(0, 8)
}

export class TemporalLearningService {
  private memoryAdapter: MemoryAdapter
  private agentManager: AgentManager
  private contextAwareMemoryService: ContextAwareMemoryService
  private maintenanceInterval: NodeJS.Timeout | null = null
  private isRunning: boolean = false

  constructor(agentManager: AgentManager) {
    this.memoryAdapter = new MemoryAdapter()
    this.agentManager = agentManager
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

      // Insetead, we delete memories that are more than 3 months old
      if (CONFIG.memory.cleanup.enabled) {
        const cleanupCandidates = recentMemories.memories.filter(
          (memory) =>
            memory.createdAt &&
            new Date(memory.createdAt).getTime() < Date.now() - 3 * 30 * 24 * 60 * 60 * 1000,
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

      const agent = (await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
        with: {
          character: true,
        },
      })) as any
      if (!agent) {
        logger.warn(`Agent ${agentId} not found for feedback processing`)
        return
      }
      if (!agent.character) {
        logger.warn(`Agent ${agentId} has no character for feedback processing`)
        return
      }

      let immediateChangesApplied = false
      if (feedback.feedbackText) {
        logger.debug("Analyzing rejection feedback for immediate instructions")

        const shouldAnalyze = await this.checkIfShouldApplyImmediateInstructions(
          feedback.feedbackText,
          memory,
          agent.character,
        )
        logger.debug(
          "Will do immediate instruction: ",
          shouldAnalyze.shouldApply,
          shouldAnalyze.shouldApply ? "" : ` Reasoning: ${shouldAnalyze.reasoning}`,
        )

        if (shouldAnalyze.shouldApply) {
          const immediateAnalysis = await this.analyzeForImmediateInstructions(
            feedback.feedbackText,
            agent.character,
            memory,
          )

          if (immediateAnalysis.instructions.length === 0) {
            logger.warn(
              "Gate passed but no instructions generated from feedback. Consider reviewing feedback analysis.",
              { feedbackText: feedback.feedbackText, agentId },
            )
          }

          const updateResult = await applyImmediateCharacterUpdates(
            agentId,
            agent.character,
            immediateAnalysis.instructions,
          )

          if (updateResult.success && updateResult.appliedChanges.length > 0) {
            immediateChangesApplied = true
            logger.info(`Applied ${updateResult.appliedChanges.length} immediate changes:`, {
              changes: updateResult.appliedChanges,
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
          } else if (immediateAnalysis.instructions.length > 0) {
            logger.warn("Instructions generated but none passed confidence threshold", {
              instructionCount: immediateAnalysis.instructions.length,
              agentId,
            })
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

      const feedbackKeywords =
        feedback.feedbackText && feedback.feedbackText.trim().length > 0
          ? extractFeedbackKeywords(feedback.feedbackText)
          : []

      let updatedTags: string[] | undefined
      if (feedbackKeywords.length > 0) {
        const existingTags = new Set(memory.tags || [])
        let tagsMutated = false
        for (const keyword of feedbackKeywords) {
          const avoidTag = `avoid:${keyword}`
          const feedbackTag = `feedback:${keyword}`
          if (!existingTags.has(avoidTag)) {
            existingTags.add(avoidTag)
            tagsMutated = true
          }
          if (!existingTags.has(feedbackTag)) {
            existingTags.add(feedbackTag)
            tagsMutated = true
          }
        }
        if (tagsMutated) {
          updatedTags = Array.from(existingTags)
          logger.info("Augmented memory tags with rejection keywords", {
            memoryId,
            agentId,
            keywords: feedbackKeywords,
          })
        } else {
          logger.debug("Rejection keywords already present on memory tags", {
            memoryId,
            agentId,
            keywords: feedbackKeywords,
          })
        }
      }

      // Create feedback object
      const feedbackObj = {
        score: feedbackScore,
        type: feedbackType,
        reason: feedback.feedbackText || `${feedback.type} feedback`,
        userId: feedback.userId,
        timestamp: new Date(),
        keywords: feedbackKeywords.length > 0 ? feedbackKeywords : undefined,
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
        feedback: feedbackObj,
        tags: updatedTags,
      })

      logger.debug(`Successfully processed ${feedback.type} feedback for memory ${memoryId}`, {
        feedbackScore,
        feedbackType,
        hasEvolution: !immediateChangesApplied,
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
    character?: InferSelectModel<typeof charactersTable>,
  ): Promise<{
    shouldApply: boolean
    reasoning: string
  }> {
    try {
      const memoryContext = memory
        ? {
            action: memory.action,
            platform: memory.platform,
            content: memory.content,
          }
        : null
      const prompt = `You are analyzing user feedback to determine if it contains instructions or critique that implies changes to an AI character's style, topics, or behavior.

${
  memoryContext
    ? `<context>
Action: ${memoryContext.action || "unknown"}
Platform: ${memoryContext.platform || "unknown"}
Content: "${memoryContext.content || "unknown"}"
</context>`
    : ""
}

<feedback>
"${feedbackText}"
</feedback>

${
  character
    ? `
The personality of this agent is defined with the following properties:
What the character likes to talk about:
<topics>
${character.topics?.join(", ")}
</topics>
What the character is like:
<adjectives>
${character.adjectives?.join(", ")}
</adjectives>
What the character knows:
<knowledge>
${character.knowledge?.join(", ")}
</knowledge>
What the character's backstory is:
<lore>
${character.lore?.join(", ")}
</lore>
What the character's background is:
<bio>
${character.bio?.join(", ")}
</bio>
`
    : ""
}

<task>
Analyze this feedback to determine if it contains explicit instructions OR implicit critique that suggests changes to style, topics, tone, or behavior. This is feedback from a user for an AI system.

Return TRUE for:
1. Direct instructions: "Don't use hashtags", "Never talk about politics", "Use more emojis"
2. Implicit style critique: "This is too formal", "Too casual", "Sounds robotic", "Too long", "Too short"
3. Tone feedback: "Too aggressive", "Not engaging enough", "Boring", "Too salesy"
4. Topic-related: "Why are you talking about this?", "Stay on topic", "This isn't relevant"
5. Quality critique that implies a fix: "This doesn't sound like me", "Too generic", "Needs more personality"

Return FALSE only for:
- Pure emotional reactions with no implied fix: "I hate this", "This sucks"
- Questions without critique: "What is this?"
- Completely unrelated messages

IMPORTANT: When in doubt, return TRUE. It's better to analyze feedback that might not apply than to miss feedback that should update the character.

The shouldApply field must be a boolean value (true or false), not a string.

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
            action: memory.action,
            platform: memory.platform,
            content: memory.content,
          }
        : null

      const prompt = `You are analyzing user feedback to determine changes that should be made to an AI character. Your job is to INFER actionable changes from both explicit instructions AND implicit critique.

${
  memoryContext
    ? `<context>
Action: ${memoryContext.action || "unknown"}
Platform: ${memoryContext.platform || "unknown"}
Content: "${memoryContext.content || "unknown"}"
</context>`
    : ""
}

<feedback>
"${feedbackText}"
</feedback>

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

<task>
Analyze the feedback and generate character updates. You should INFER changes from both explicit instructions AND implicit critique.

PROPERTY TYPES:
1. style_all / style_chat / style_post - How the character communicates
2. topics - What subjects the character discusses
3. knowledge - Facts the character knows
4. lore - Character's backstory
5. bio - Character's self-description

INFERENCE RULES - Convert critique into actionable changes:

| Feedback | Inferred Change |
|----------|-----------------|
| "This is too formal" | style: ADD "Use casual, conversational tone" |
| "Too casual" | style: ADD "Be more professional and polished" |
| "This is boring" | style: ADD "Be more engaging and dynamic" |
| "Too long" | style: ADD "Keep posts concise and punchy" |
| "Too short" | style: ADD "Provide more detail and depth" |
| "Sounds robotic" | style: ADD "Write with natural, human voice" |
| "Too salesy" | style: ADD "Avoid promotional language" |
| "Too aggressive" | style: ADD "Be more friendly and approachable" |
| "Not engaging" | style: ADD "Ask questions, use hooks" |
| "Too generic" | style: ADD "Be more specific and unique" |
| "Why talking about X?" | topics: REMOVE "X" |
| "Stay on topic" | style: ADD "Stay focused on core topics" |
| "This doesn't sound like me" | style: ADD "Match the authentic voice" |

EXPLICIT INSTRUCTIONS - Apply directly:
- "Don't use hashtags" → style_post: ADD "Never use hashtags"
- "Never talk about politics" → topics: REMOVE "politics"
- "Use more emojis" → style: ADD "Use emojis liberally"
- "Be more professional" → style: ADD "Maintain professional tone"

OUTPUT REQUIREMENTS:
- For each change, specify targetProperty, add/remove arrays, confidence (0.5-1.0), and reasoning
- Use confidence 0.7+ for explicit instructions
- Use confidence 0.5-0.7 for inferred changes from implicit feedback
- ALWAYS try to generate at least one change if the feedback implies any dissatisfaction
- The add/remove arrays should contain SHORT, actionable style rules (not long sentences)

If truly no actionable feedback is present, return an empty array.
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
            action: memory.action,
            platform: memory.platform,
            content: memory.content,
          }
        : null

      const prompt = `You are analyzing user feedback about an AI agent's social media action. Your job is to determine the sentiment, identify specific issues, and provide actionable insights.

${
  memoryContext
    ? `<context>
Action: ${memoryContext.action || "unknown"}
Platform: ${memoryContext.platform || "unknown"}
Content: "${memoryContext.content || "unknown"}"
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
}
