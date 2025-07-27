import logger from "@squib/logger"
import { FullTwitterAgent } from "../../types/agent"
import {
  Tweet,
  TwitterAction,
  TwitterActionData,
  TwitterAgentSettings,
  TwitterCredentials,
  TwitterSuccessData,
  actionsTable,
  agentMetricsTable,
  db,
  desc,
  eq,
  sql,
} from "@squib/db"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { Memory } from "../../memory/types"
import { BaseMemoryContext } from "../../memory/context-types"
import callLLM from "@squib/llm"
import { z } from "zod"
import {
  formatTweetForPrompt,
  sendLikeToTwitter,
  sendQuoteToTwitter,
  sendReplyToTwitter,
  sendRepostToTwitter,
} from "./utils"
import { TwitterClient } from "./client"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { ANTHROPIC_KEY } from "../../index"
import { CONFIG } from "sigma-engine/src/config"

type ActionType = "like" | "reply" | "repost" | "quote"

interface ScoredAction {
  id: string
  type: ActionType
  tweetId: string
  score: number
  reasoning: string
  content?: string // For replies and quotes
  priority: number // Higher number = higher priority
  queuedAt: Date
  tweet: Tweet
  memoryId?: string // ID of the memory storing this action decision
}

interface ActionRateLimits {
  like: { count: number; limit: number; resetAt: Date }
  reply: { count: number; limit: number; resetAt: Date }
  repost: { count: number; limit: number; resetAt: Date }
  quote: { count: number; limit: number; resetAt: Date }
}

// Zod schemas for LLM responses
const actionScoringSchema = z.object({
  actions: z.array(
    z.object({
      type: z.enum(["like", "reply", "repost", "quote", "none"]),
      score: z.number().min(0).max(10),
      reasoning: z.string(),
      content: z.string().optional(),
    }),
  ),
  overallAssessment: z.string(),
  shouldEngage: z.boolean(),
})

const replyGenerationSchema = z.object({
  reply: z.string(),
  reasoning: z.string(),
  tone: z.string(),
})

const quoteGenerationSchema = z.object({
  quote: z.string(),
  reasoning: z.string(),
  perspective: z.string(),
})

export class TwitterInteractionClient {
  private agentData: FullTwitterAgent
  private settings: TwitterAgentSettings
  private credentials: TwitterCredentials
  private memoryAdapter: MemoryAdapter | null = null
  private runtime: SigmaRuntime
  private isRunning: boolean = false
  private processingInterval: NodeJS.Timeout | null = null
  private executionInterval: NodeJS.Timeout | null = null
  private proxyConfig: AgentProxyConfig

  // Priority queue for actions
  private actionQueue: ScoredAction[] = []

  // Rate limiting tracking
  private rateLimits: ActionRateLimits = {
    like: { count: 0, limit: 0, resetAt: new Date() },
    reply: { count: 0, limit: 0, resetAt: new Date() },
    repost: { count: 0, limit: 0, resetAt: new Date() },
    quote: { count: 0, limit: 0, resetAt: new Date() },
  }

  // Time-based action tracking for even distribution
  private lastActionTimestamps: Record<ActionType, Date | null> = {
    like: null,
    reply: null,
    repost: null,
    quote: null,
  }

  private readonly EXECUTION_INTERVAL_MS = 2 * 60 * 1000 // 2 minutes
  private readonly MAX_ACTIONS_PER_PROCESSING = 10
  private readonly QUEUE_MAX_SIZE = 100

  // Dynamic processing interval based on action frequencies
  private processingIntervalMs: number = 10 * 60 * 1000 // Default 10 minutes

  // Startup delay tracking
  private startupTime: Date | null = null

  constructor(agentData: FullTwitterAgent, runtime: SigmaRuntime, proxyConfig?: AgentProxyConfig) {
    this.agentData = agentData
    this.settings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.runtime = runtime
    this.proxyConfig = proxyConfig || { enabled: false }
  }

  async initialize(): Promise<void> {
    try {
      // Initialize memory system
      this.memoryAdapter = new MemoryAdapter()

      // Calculate dynamic processing interval
      this.calculateProcessingInterval()

      // Initialize rate limits from settings
      this.initializeRateLimits()

      // Load existing action queue from cache
      await this.loadActionQueue()

      // Load last action timestamps for time-based penalties
      await this.loadActionTimestamps()

      // Set startup time for delay calculations
      this.startupTime = new Date(Date.now() + 30 * 1000) // defaults to 30 seconds in the future

      logger.info(
        `TwitterInteractionClient initialized for agent ${this.agentData.id} with processing interval ${this.processingIntervalMs / 1000}s`,
      )
    } catch (error) {
      logger.error("Failed to initialize TwitterInteractionClient:", error)
      throw error
    }
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn("TwitterInteractionClient is already running")
      return
    }

    this.isRunning = true
    logger.info("Starting TwitterInteractionClient...")

    // // Initial processing
    // await this.processUnprocessedTweets()

    // Set up periodic processing
    this.processingInterval = setInterval(async () => {
      try {
        await this.processUnprocessedTweets()
      } catch (error) {
        logger.error("Error during scheduled tweet processing:", error)
      }
    }, this.processingIntervalMs)

    // Set up periodic action execution
    this.executionInterval = setInterval(async () => {
      try {
        await this.executeQueuedActions()
      } catch (error) {
        logger.error("Error during scheduled action execution:", error)
      }
    }, this.EXECUTION_INTERVAL_MS)

    logger.info("TwitterInteractionClient started successfully")
  }

  async stop(): Promise<void> {
    this.isRunning = false

    if (this.processingInterval) {
      clearInterval(this.processingInterval)
      this.processingInterval = null
    }

    if (this.executionInterval) {
      clearInterval(this.executionInterval)
      this.executionInterval = null
    }

    // Save action queue to cache
    await this.saveActionQueue()

    // Save action timestamps to cache
    await this.saveActionTimestamps()

    logger.info("TwitterInteractionClient stopped")
  }

  private calculateProcessingInterval(): void {
    // Calculate the shortest action interval to determine processing frequency
    const actionLimits = [
      this.settings.maxLikesPerWeek,
      this.settings.maxRepliesPerWeek,
      this.settings.maxRepostsPerWeek,
      this.settings.maxQuotesPerWeek,
    ].filter((limit) => limit > 0)

    if (actionLimits.length === 0) {
      // No actions enabled, use default
      this.processingIntervalMs = 10 * 60 * 1000 // 10 minutes
      return
    }

    // Find the shortest interval (highest frequency action)
    const maxActionsPerWeek = Math.max(...actionLimits)
    const weekInMs = 7 * 24 * 60 * 60 * 1000
    const shortestActionInterval = weekInMs / maxActionsPerWeek

    // Processing interval is 1/4 of the shortest action interval, but at least 10 minutes
    const calculatedInterval = Math.max(
      2 * 60 * 1000, // minimum 2 minutes
      shortestActionInterval / 4,
    )

    this.processingIntervalMs = calculatedInterval
    logger.debug(
      `Calculated processing interval: ${this.processingIntervalMs / 1000}s based on max ${maxActionsPerWeek} actions/week`,
    )
  }

  private initializeRateLimits(): void {
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - now.getDay()) // Start of current week
    weekStart.setHours(0, 0, 0, 0)

    const nextWeek = new Date(weekStart)
    nextWeek.setDate(weekStart.getDate() + 7)

    this.rateLimits = {
      like: {
        count: 0,
        limit: this.settings.maxLikesPerWeek,
        resetAt: nextWeek,
      },
      reply: {
        count: 0,
        limit: this.settings.maxRepliesPerWeek,
        resetAt: nextWeek,
      },
      repost: {
        count: 0,
        limit: this.settings.maxRepostsPerWeek,
        resetAt: nextWeek,
      },
      quote: {
        count: 0,
        limit: this.settings.maxQuotesPerWeek,
        resetAt: nextWeek,
      },
    }
  }

  private async processUnprocessedTweets(): Promise<void> {
    if (!this.memoryAdapter) return

    try {
      // Find unprocessed tweets from memory
      const unprocessedTweets = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        action: "fetch",
        platform: "twitter",
        status: "executed",
        tags: ["fetched"],
        limit: this.MAX_ACTIONS_PER_PROCESSING,
        orderBy: "recency",
      })

      // Filter for actually unprocessed tweets (those without a corresponding interaction decision)
      let tweetsToProcess = []
      for (const memory of unprocessedTweets.memories) {
        if (!memory.platformId) continue

        // Check if we've already made a decision about this tweet
        const existingDecision = await this.getExistingDecision(memory.platformId)
        if (!existingDecision) {
          tweetsToProcess.push(memory)
        }
      }

      if (tweetsToProcess.length === 0) {
        logger.debug("No unprocessed tweets found, attempting to trigger fetch")

        // Try to trigger a manual fetch if no tweets are available
        try {
          const twitterClient = this.runtime.getPlatformClient()
          if (twitterClient && typeof (twitterClient as any).triggerFetch === "function") {
            await (twitterClient as any).triggerFetch()

            // Try again after fetch to see if we got new tweets
            const newTweets = await this.memoryAdapter.searchMemories({
              agentId: this.agentData.id,
              action: "fetch",
              platform: "twitter",
              status: "executed",
              tags: ["fetched"],
              limit: this.MAX_ACTIONS_PER_PROCESSING,
              orderBy: "recency",
            })

            const newTweetsToProcess = []
            for (const memory of newTweets.memories) {
              if (!memory.platformId) continue

              // Check if we've already made a decision about this tweet
              const existingDecision = await this.getExistingDecision(memory.platformId)
              if (!existingDecision) {
                newTweetsToProcess.push(memory)
              }
            }

            if (newTweetsToProcess.length === 0) {
              logger.debug("No tweets found even after manual fetch, waiting for next interval")
              return
            }

            logger.info(`Found ${newTweetsToProcess.length} tweets after manual fetch`)
            // Replace tweetsToProcess with the new tweets
            tweetsToProcess = newTweetsToProcess
          } else {
            logger.debug("Could not trigger manual fetch, waiting for next interval")
            return
          }
        } catch (error) {
          logger.error("Failed to trigger manual fetch:", error)
          return
        }
      }

      logger.info(`Processing ${tweetsToProcess.length} unprocessed tweets`)

      // Process each tweet
      for (const memory of tweetsToProcess) {
        try {
          await this.processTweetForActions(memory)
        } catch (error) {
          logger.error(`Failed to process tweet ${memory.platformId}:`, error)
        }
      }

      // Save updated queue
      await this.saveActionQueue()
    } catch (error) {
      logger.error("Failed to process unprocessed tweets:", error)
    }
  }

  private async processTweetForActions(memory: Memory): Promise<void> {
    // Reconstruct tweet data from memory
    if (!memory.platformId) return

    // Parse enriched content format: @username: text\n[X likes, Y retweets, Z replies]
    let tweetText = memory.content
    let username = "unknown"
    let likes = 0
    let retweets = 0
    let replies = 0

    // Extract username and text
    const contentMatch = memory.content.match(
      /^@(\w+): (.+?)\n\[(\d+) likes, (\d+) retweets, (\d+) replies\]$/s,
    )
    if (contentMatch) {
      username = contentMatch[1]
      tweetText = contentMatch[2]
      likes = parseInt(contentMatch[3])
      retweets = parseInt(contentMatch[4])
      replies = parseInt(contentMatch[5])
    } else {
      // Fallback for old format - just extract username if present
      const usernameMatch = memory.content.match(/^@(\w+):/)
      if (usernameMatch) {
        username = usernameMatch[1]
        tweetText = memory.content.substring(usernameMatch[0].length).trim()
      }
    }

    // Parse tweet data from memory content
    const tweetData: Tweet = {
      id: memory.platformId,
      text: tweetText,
      userId: memory.targetUserId || "",
      username: username,
      likes: likes,
      retweets: retweets,
      replies: replies,
      hashtags: [],
      mentions: [],
      urls: [],
      photos: [],
      videos: [],
      thread: [],
      timestamp: memory.createdAt.getTime(),
      timeParsed: memory.createdAt,
      permanentUrl: `https://twitter.com/${username}/status/${memory.platformId}`,
      isReply: false,
      isRetweet: false,
      isQuoted: false,
      poll: null,
    }

    // Extract hashtags from the actual tweet text
    const hashtagMatches = tweetText.match(/#\w+/g)
    if (hashtagMatches) {
      tweetData.hashtags = hashtagMatches.map((tag) => tag.substring(1))
    }

    // Extract mentions from the actual tweet text
    const mentionMatches = tweetText.match(/@\w+/g)
    if (mentionMatches) {
      tweetData.mentions = mentionMatches.map((mention) => ({
        id: "",
        username: mention.substring(1),
        name: mention.substring(1),
      }))
    }

    // Skip if we've already processed this tweet recently
    if (!tweetData.id) {
      logger.debug(`Skipping tweet - no ID`)
      return
    }

    const existingDecision = await this.getExistingDecision(tweetData.id)
    if (existingDecision) {
      logger.debug(`Skipping tweet ${tweetData.id} - already processed`)
      return
    }

    // Skip our own tweets
    if (
      tweetData.userId === this.credentials.username ||
      tweetData.username === this.credentials.username
    ) {
      logger.debug(`Skipping own tweet ${tweetData.id}`)
      await this.storeDecision(tweetData.id, "none", 0, "Skipping own tweet")
      return
    }

    // Get character and recent context
    const character = this.agentData.character
    if (!character) {
      logger.error("No character data available")
      return
    }

    // Get relevant memories for context (using 'reply' as default for general interaction context)
    const contextResult = await this.getRelevantContext(tweetData, "reply")

    // Score potential actions using LLM
    const actionScores = await this.scoreActionsForTweet(
      tweetData,
      character,
      contextResult.memories,
      contextResult.structuredContext,
    )

    // Queue high-scoring actions
    for (const action of actionScores) {
      if (action.type !== "none" && action.score >= this.getActionThreshold(action.type)) {
        await this.queueAction({
          id: `${tweetData.id}_${action.type}_${Date.now()}`,
          type: action.type,
          tweetId: tweetData.id!,
          score: action.score,
          reasoning: action.reasoning,
          content: action.content,
          priority: this.calculatePriority(action.score, tweetData),
          queuedAt: new Date(),
          tweet: tweetData,
        })
      } else {
        if (action.type === "none") {
          logger.debug(
            `Skipping ${action.type} action for tweet ${tweetData.id} - recommended action is none`,
          )
        } else {
          const threshold = this.getActionThreshold(action.type)
          const timePenalty = this.calculateTimePenalty(action.type)
          logger.debug(
            `Skipping ${action.type} action for tweet ${tweetData.id} - score ${action.score} below threshold ${threshold} (time penalty: ${timePenalty})`,
          )
        }
      }
    }

    // Store decision to avoid reprocessing
    const bestAction = actionScores.reduce((best, current) =>
      current.score > best.score ? current : best,
    )
    await this.storeDecision(tweetData.id, bestAction.type, bestAction.score, bestAction.reasoning)
  }

  private async scoreActionsForTweet(
    tweet: Tweet,
    character: any,
    contextMemories: Memory[],
    structuredContext?: string[],
  ): Promise<
    Array<{
      type: ActionType | "none"
      score: number
      reasoning: string
      content?: string
    }>
  > {
    try {
      const formattedTweet = formatTweetForPrompt(tweet)
      if (!formattedTweet) {
        return [
          {
            type: "none",
            score: 0,
            reasoning: "Tweet is too short or invalid",
          },
        ]
      }

      // Build enhanced context using structured memory context
      const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
      const styleText = [...(character.style?.all || []), ...(character.style?.chat || [])].join(
        ", ",
      )

      // Use structured context if available, otherwise fall back to simple context
      const contextSections =
        structuredContext && structuredContext.length > 0
          ? structuredContext.join("\n\n")
          : contextMemories.length > 0
            ? `<basic_context>\nRecent relevant context:\n${contextMemories.map((m) => `- ${m.content}`).join("\n")}\n</basic_context>`
            : `<basic_context>\nNo relevant previous context\n</basic_context>`

      const prompt = `You are ${character.name}, deciding how to engage with a Twitter post.

<character>
<bio>${bioText}</bio>
<style>${styleText}</style>
<topics>${character.topics?.join(", ") || ""}</topics>
<adjectives>${character.adjectives?.join(", ") || ""}</adjectives>
</character>

<tweet>
Author: @${tweet.username}
Text: "${formattedTweet}"
Engagement: ${tweet.likes || 0} likes, ${tweet.retweets || 0} retweets, ${tweet.replies || 0} replies
${tweet.hashtags.length > 0 ? `Hashtags: ${tweet.hashtags.join(", ")}` : ""}
${tweet.mentions.length > 0 ? `Mentions: ${tweet.mentions.map((m) => `@${m.username}`).join(", ")}` : ""}
</tweet>

${contextSections}

<task>
Analyze this tweet and decide what actions to take. Consider:
1. Like: Simple appreciation/agreement (score 1-10)
2. Reply: Thoughtful response that adds value (score 1-10)  
3. Repost: Amplify the message to your audience (score 1-10)
4. Quote: Add your perspective/commentary (score 1-10)
5. None: No engagement needed (score 1-10)

For each action, provide a score (1-10) and reasoning. Higher scores mean stronger recommendation.
Only suggest replies/quotes if you have something meaningful to add.
Consider your character's expertise, interests, and communication style.
</task>`

      const response = await callLLM<z.infer<typeof actionScoringSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "small", // Use small model for scoring to save costs
        maxTokens: 1500,
        temperature: 0.7,
        zodSchema: actionScoringSchema,
      })

      if (!response?.actions) {
        logger.warn("Invalid response from action scoring LLM, we got:", response)
        return [{ type: "none", score: 0, reasoning: "Failed to score actions" }]
      }

      // Generate actual content for replies and quotes that scored high
      const actionsWithContent = []
      for (const action of response.actions) {
        if (action.type === "reply" && action.score >= 7 && !action.content) {
          const replyContent = await this.generateReply(tweet, character, contextMemories)
          actionsWithContent.push({
            ...action,
            content: replyContent,
          })
        } else if (action.type === "quote" && action.score >= 7 && !action.content) {
          const quoteContent = await this.generateQuote(tweet, character, contextMemories)
          actionsWithContent.push({
            ...action,
            content: quoteContent,
          })
        } else {
          actionsWithContent.push(action)
        }
      }

      return actionsWithContent
    } catch (error) {
      logger.error("Failed to score actions for tweet:", error)
      return [{ type: "none", score: 0, reasoning: "Error in scoring process" }]
    }
  }

  private async generateReply(
    tweet: Tweet,
    character: any,
    contextMemories: Memory[],
  ): Promise<string> {
    try {
      const contextText =
        contextMemories.length > 0
          ? contextMemories.map((m) => `- ${m.content}`).join("\n")
          : "No relevant previous context"

      const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
      const styleText = character.style?.chat?.join(", ") || ""
      const maxLength = character.replyLengthConstraints?.max || 280

      const prompt = `You are ${character.name}, crafting a thoughtful reply to this tweet.

<character>
<bio>${bioText}</bio>
<style>${styleText}</style>
<reply_examples>${
        character.messageExamples
          ?.flat()
          .filter((ex: any) => ex.content?.text)
          .slice(0, 3)
          .map((ex: any) => ex.content.text)
          .join("\n") || ""
      }</reply_examples>
</character>

<original_tweet>
@${tweet.username}: "${tweet.text}"
</original_tweet>

<context>
${contextText}
</context>

<task>
Write a thoughtful reply that:
- Adds value to the conversation
- Reflects your expertise and perspective  
- Matches your communication style
- Is concise and engaging (max ${maxLength} characters)
- Feels natural and authentic to your character

Be helpful, insightful, or thought-provoking. Avoid generic responses.
</task>`

      const response = await callLLM<z.infer<typeof replyGenerationSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "large", // Use large model for content generation
        maxTokens: 800,
        temperature: 0.8,
        zodSchema: replyGenerationSchema,
      })

      return response?.reply || "Thanks for sharing this!"
    } catch (error) {
      logger.error("Failed to generate reply:", error)
      return "Thanks for sharing this!"
    }
  }

  private async generateQuote(
    tweet: Tweet,
    character: any,
    contextMemories: Memory[],
  ): Promise<string> {
    try {
      const contextText =
        contextMemories.length > 0
          ? contextMemories.map((m) => `- ${m.content}`).join("\n")
          : "No relevant previous context"

      const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
      const styleText = character.style?.post?.join(", ") || ""
      const maxLength = character.postLengthConstraints?.max || 280

      const prompt = `You are ${character.name}, adding your perspective to this tweet via quote tweet.

<character>
<bio>${bioText}</bio>
<style>${styleText}</style>
<post_examples>${character.postExamples?.slice(0, 3).join("\n") || ""}</post_examples>
</character>

<original_tweet>
@${tweet.username}: "${tweet.text}"
</original_tweet>

<context>
${contextText}
</context>

<task>
Write a quote tweet that:
- Adds your unique perspective or insight
- Complements the original tweet
- Reflects your expertise and viewpoint
- Matches your posting style
- Is concise and impactful (max ${maxLength} characters)

Your quote should provide additional value - analysis, context, or a different angle.
</task>`

      const response = await callLLM<z.infer<typeof quoteGenerationSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "large", // Use large model for content generation
        maxTokens: 800,
        temperature: 0.8,
        zodSchema: quoteGenerationSchema,
      })

      return response?.quote || "Great point!"
    } catch (error) {
      logger.error("Failed to generate quote:", error)
      return "Great point!"
    }
  }

  private async getRelevantContext(
    tweet: Tweet,
    actionType: ActionType,
  ): Promise<{
    memories: Memory[]
    structuredContext: string[]
  }> {
    if (!this.memoryAdapter) {
      return { memories: [], structuredContext: [] }
    }

    try {
      // Get temporal learning service and context-aware memory service
      const temporalService = await import("../../index").then((m) =>
        m.agentManager.getTemporalLearningService(),
      )
      const contextAwareMemoryService = temporalService.getContextAwareMemoryService()

      // Build memory context for this interaction
      const memoryContext: BaseMemoryContext = {
        platform: "twitter",
        actionType: actionType,
        agentId: this.agentData.id,
        characterId: this.agentData.characterId ?? undefined,
        targetContent: tweet.text || undefined,
        query: `${actionType} interaction with tweet: ${tweet.text?.substring(0, 100)}`,
      }

      // Get categorized memories using the new service
      const memoryResponse = await contextAwareMemoryService.getDefaultMemoryContext(memoryContext)

      logger.debug(
        `Retrieved ${memoryResponse.contextMetrics.totalMemoriesRetrieved} memories for ${actionType} interaction`,
        {
          tweetId: tweet.id,
          categoriesPopulated: memoryResponse.contextMetrics.categoriesPopulated,
        },
      )

      return {
        memories: memoryResponse.categorizedMemories.allMemories,
        structuredContext: memoryResponse.structuredContext.sections,
      }
    } catch (error) {
      logger.error("Failed to get relevant context:", error)
      return { memories: [], structuredContext: [] }
    }
  }

  /**
   * Store action decision as memory for learning purposes
   */
  private async storeActionDecisionMemory(action: ScoredAction): Promise<string | null> {
    if (!this.memoryAdapter) return null

    try {
      const memoryId = await this.memoryAdapter.createMemory({
        agentId: this.agentData.id,
        action: action.type,
        content: action.content || `${action.type} tweet: "${action.tweet.text}"`,
        platform: "twitter",
        context: {
          reasoning: action.reasoning,
          characterName: this.agentData.character?.name,
        },
        platformId: action.tweetId,
        targetUserId: action.tweet.userId,
        status: "pending",
        tags: [
          action.type,
          `score_${Math.round(action.score)}`,
          `priority_${action.priority > 7 ? "high" : action.priority > 4 ? "medium" : "low"}`,
          ...(action.tweet.hashtags || []),
        ],
        generateEmbedding: true,
      })

      logger.debug(
        `Stored action decision memory ${memoryId} for ${action.type} on tweet ${action.tweetId}`,
      )
      return memoryId
    } catch (error) {
      logger.error(`Failed to store action decision memory for ${action.type}:`, error)
      return null
    }
  }

  /**
   * Update action memory when action is executed
   */
  private async updateActionMemoryAsExecuted(
    memoryId: string,
    actionId: string,
    executed: boolean,
    executionData?: any,
  ): Promise<void> {
    if (!this.memoryAdapter) return

    try {
      // Since we can't update status directly, we'll rely on the cache-based tracking
      logger.debug(`Action memory ${memoryId} - executed: ${executed}, actionId: ${actionId}`)
    } catch (error) {
      logger.error(`Failed to update action memory ${memoryId}:`, error)
    }
  }

  private getActionThreshold(actionType: ActionType): number {
    // Check if action type is disabled
    if (this.rateLimits[actionType].limit === 0) return 10 // Disabled

    // Check weekly limit hard cap
    if (this.getRemainingActions(actionType) <= 0) {
      return 10 // Disabled if weekly limit reached
    }

    // Calculate time-based penalty for even distribution
    const timePenalty = this.calculateTimePenalty(actionType)

    // Base threshold - reasonable bar for quality
    const baseThreshold = CONFIG.twitter.actionThresholds[actionType]

    // Apply time penalty to encourage even spacing
    return baseThreshold + timePenalty
  }

  private calculateTimePenalty(actionType: ActionType): number {
    const lastAction = this.lastActionTimestamps[actionType]

    // No penalty if this action type has never been taken
    if (!lastAction) return 0

    const timeSinceAction = Date.now() - lastAction.getTime()
    const weeklyLimit = this.rateLimits[actionType].limit

    if (weeklyLimit === 0) return 10 // Disabled

    // Calculate ideal interval between actions (in milliseconds)
    const weekInMs = 7 * 24 * 60 * 60 * 1000
    const idealInterval = weekInMs / weeklyLimit
    const quarterInterval = idealInterval / 4

    // Apply graduated penalties based on time since last action
    if (timeSinceAction < quarterInterval) {
      return 10 // Disabled for first quarter of interval
    } else if (timeSinceAction < quarterInterval * 2) {
      return 3 // Heavy penalty for second quarter
    } else if (timeSinceAction < quarterInterval * 3) {
      return 2 // Medium penalty for third quarter
    } else if (timeSinceAction < idealInterval) {
      return 1 // Light penalty for fourth quarter
    } else {
      return 0 // No penalty after full interval has passed
    }
  }

  private calculatePriority(score: number, tweet: Tweet): number {
    let priority = score

    // Boost priority for mentions
    if (tweet.mentions.some((m) => m.username === this.credentials.username)) {
      priority += 3
    }

    // Boost priority for high engagement
    const totalEngagement = (tweet.likes || 0) + (tweet.retweets || 0) + (tweet.replies || 0)
    if (totalEngagement > 1000) priority += 1
    if (totalEngagement > 10000) priority += 1

    // Boost priority for recent tweets
    const ageInHours = tweet.timestamp ? (Date.now() - tweet.timestamp) / (1000 * 60 * 60) : 24
    if (ageInHours < 1) priority += 2
    else if (ageInHours < 6) priority += 1

    return priority
  }

  private async queueAction(action: ScoredAction): Promise<void> {
    // Check if this action type is disabled
    if (this.getActionControlState(action.type) === "disabled") {
      logger.debug(`Action ${action.type} is disabled, skipping`)
      return
    }

    // Check if we have budget for this action
    if (this.getRemainingActions(action.type) <= 0) {
      logger.debug(`No remaining budget for ${action.type}, skipping`)
      return
    }

    // Store action decision as memory
    const memoryId = await this.storeActionDecisionMemory(action)
    if (memoryId) {
      // Add memory ID to action for later reference
      action.memoryId = memoryId
    }

    // Add to queue
    this.actionQueue.push(action)

    // Sort by priority (higher first)
    this.actionQueue.sort((a, b) => b.priority - a.priority)

    // Trim queue if too large
    if (this.actionQueue.length > this.QUEUE_MAX_SIZE) {
      this.actionQueue = this.actionQueue.slice(0, this.QUEUE_MAX_SIZE)
    }

    logger.debug(
      `Queued ${action.type} action for tweet ${action.tweetId} with priority ${action.priority}`,
    )
  }

  private async executeQueuedActions(): Promise<void> {
    if (this.actionQueue.length === 0) {
      logger.info("No actions to execute, skipping execution")
      return
    }

    // Reset rate limits if needed
    this.resetRateLimitsIfNeeded()

    // Find next executable action
    let executedAny = false
    for (let i = 0; i < this.actionQueue.length; i++) {
      const action = this.actionQueue[i]

      if (this.canExecuteAction(action.type)) {
        try {
          switch (this.getActionControlState(action.type)) {
            case "auto":
              const result = await this.sendAction(this.scoredActionToTwitterAction(action))
              const autoActionResult = await db
                .insert(actionsTable)
                .values({
                  agentId: this.agentData.id,
                  client: "twitter",
                  type: action.type,
                  status: "approved",
                  data: this.scoredActionToTwitterAction(action, result),
                })
                .returning({ id: actionsTable.id })

              await this.updateMetrics(action.type)

              // Update memory to mark as executed
              if (action.memoryId) {
                await this.updateActionMemoryAsExecuted(
                  action.memoryId,
                  autoActionResult[0].id,
                  true,
                )
              }
              break
            case "approval":
              const pendingActionResult = await db
                .insert(actionsTable)
                .values({
                  agentId: this.agentData.id,
                  client: "twitter",
                  type: action.type,
                  status: "pending",
                  data: this.scoredActionToTwitterAction(action),
                })
                .returning({ id: actionsTable.id })

              // Store memory ID mapping for later use in approval/rejection
              if (action.memoryId) {
                await this.runtime.setCache(
                  `action_memory_${pendingActionResult[0].id}`,
                  action.memoryId,
                  new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
                )
              }

              logger.debug(
                `Action ${action.type} queued for approval with action ID ${pendingActionResult[0].id}`,
              )
              break
            case "disabled":
              logger.debug(
                `Skipping ${action.type} action for tweet ${action.tweetId} because it's disabled`,
              )
              break
          }

          this.actionQueue.splice(i, 1)
          this.rateLimits[action.type].count++

          // Record timestamp for time-based penalty system
          this.lastActionTimestamps[action.type] = new Date()

          executedAny = true

          break
        } catch (error) {
          logger.error(
            `Failed to execute ${action.type} action for tweet ${action.tweetId}:`,
            error,
          )

          this.actionQueue.splice(i, 1)
          break
        }
      } else {
        logger.debug(
          `Skipping ${action.type} action for tweet ${action.tweetId} because it's not executable`,
        )
      }
    }

    if (executedAny) {
      await this.saveActionQueue()
      await this.saveActionTimestamps()
    }
  }

  // i hope this works
  private scoredActionToTwitterAction(
    action: ScoredAction,
    result?: TwitterSuccessData,
  ): TwitterAction {
    return {
      client: "twitter",
      type: action.type,

      ...(action.type === "quote" && { content: action.content }),
      ...(action.type === "reply" && { content: action.content }),

      ...(action.type === "quote" && { quotedTweet: action.tweet as Tweet }),
      ...(action.type === "repost" && { repostedTweet: action.tweet as Tweet }),
      ...(action.type === "like" && { likedTweet: action.tweet as Tweet }),
      ...(action.type === "reply" && { replyingTo: action.tweet as Tweet }),

      ...(result && { posted: result }),
    } as TwitterAction
  }

  private async updateMetrics(actionType: ActionType): Promise<void> {
    logger.debug(`Updating metrics for Twitter interaction: ${actionType}`)
    const typeMap = {
      like: "likesSentCount",
      reply: "repliesSentCount",
      repost: "repostsSentCount",
      quote: "quotesSentCount",
    }

    const sqlTypeMap = {
      like: "likes_sent_count",
      reply: "replies_sent_count",
      repost: "reposts_sent_count",
      quote: "quotes_sent_count",
    }

    const now = new Date()
    const currentHour = now.getHours()
    const targetHour = Math.floor(currentHour / 6) * 6 // 0, 6, 12, or 18
    const targetTime = new Date(now)
    targetTime.setHours(targetHour, 0, 0, 0)

    let currentCount = 0
    // get current metrics, and add 1 to postsSentCount
    const currentMetrics = await db.query.agentMetricsTable.findFirst({
      where: eq(agentMetricsTable.credentialsId, this.agentData.credentialsId!),
      orderBy: [desc(agentMetricsTable.time)],
    })
    if (currentMetrics) {
      currentCount = currentMetrics[typeMap[actionType] as keyof typeof currentMetrics] as number
    }

    await db
      .insert(agentMetricsTable)
      .values({
        credentialsId: this.agentData.credentialsId!,
        time: targetTime,
        [typeMap[actionType]]: currentCount + 1,
      })
      .onConflictDoUpdate({
        target: [agentMetricsTable.time, agentMetricsTable.credentialsId],
        set: {
          [typeMap[actionType]]: sql`excluded.${sqlTypeMap[actionType]} + 1`,
        },
      })
  }

  async sendAction(action: TwitterActionData): Promise<TwitterSuccessData> {
    const client = this.runtime.getPlatformClient() as TwitterClient

    if (!client) {
      throw new Error("Twitter client not available")
    }

    switch (action.type) {
      case "post":
        throw new Error("Post action routed to interaction client, this shouldn't happen")
      case "like":
        if (!action.likedTweet.id) {
          throw new Error("Liked tweet ID is missing")
        }
        await sendLikeToTwitter(action.likedTweet.id, client)
        await this.updateMetrics("like")
        return {
          tweetId: action.likedTweet.id,
          postedAt: new Date(),
        }
      case "reply":
        if (!action.content || !action.replyingTo.id) {
          throw new Error("Reply content missing")
        }
        const replyResponse = await this.executeReply(action.replyingTo.id, action.content, client)
        await this.updateMetrics("reply")
        return {
          tweetId:
            replyResponse.data?.create_tweet?.tweet_results?.result?.rest_id ||
            action.replyingTo.id,
          postedAt: new Date(),
        }
      case "repost":
        if (!action.repostedTweet.id) {
          throw new Error("Liked tweet ID is missing")
        }
        await sendRepostToTwitter(action.repostedTweet.id, client)
        await this.updateMetrics("repost")
        return {
          tweetId: action.repostedTweet.id,
          postedAt: new Date(),
        }
      case "quote":
        if (!action.content || !action.quotedTweet.id) {
          throw new Error("Quote content missing")
        }
        const quoteResponse = await this.executeQuote(action.quotedTweet.id, action.content, client)
        await this.updateMetrics("quote")
        return {
          tweetId:
            quoteResponse.data?.create_tweet?.tweet_results?.result?.rest_id ||
            action.quotedTweet.id,
          postedAt: new Date(),
        }
    }
  }

  private async executeReply(tweetId: string, content: string, client: TwitterClient) {
    const response = await sendReplyToTwitter(tweetId, content, client)
    if (response.errors && response.errors.length > 0) {
      for (const error of response.errors) {
        logger.error(`Reply action ${tweetId} failed with error (${error.code}) - ${error.message}`)
        if (error.code === 344) {
          logger.error(`We hit the rate limit, lets make sure we handle this`)
          // TODO: handle reply rate limit
        }
        // TODO: handle other errors with a generic message and a retry option
      }
    } else {
      logger.info(`Replied to tweet ${tweetId}`)
    }

    return response
  }

  private async executeQuote(tweetId: string, content: string, client: TwitterClient) {
    const response = await sendQuoteToTwitter(tweetId, content, client)
    if (response.errors && response.errors.length > 0) {
      for (const error of response.errors) {
        logger.error(`Quote action ${tweetId} failed with error (${error.code}) - ${error.message}`)
        if (error.code === 344) {
          logger.error(`We hit the rate limit, lets make sure we handle this`)
          // TODO: handle quote rate limit
        }
        if (error.code === 226) {
          logger.error(`We hit bot protection, lets make sure we handle`)
        }
        // TODO: handle other errors with a generic message and a retry option
      }
    }
    return response
  }

  // Helper methods
  private getActionControlState(actionType: ActionType) {
    const behavior = this.settings[`${actionType}Behavior` as keyof TwitterAgentSettings] as string
    return behavior as "auto" | "approval" | "disabled"
  }

  private canExecuteAction(actionType: ActionType): boolean {
    return (
      this.getActionControlState(actionType) !== "disabled" &&
      this.getRemainingActions(actionType) > 0
    )
  }

  private getRemainingActions(actionType: ActionType): number {
    const limit = this.rateLimits[actionType]
    return Math.max(0, limit.limit - limit.count)
  }

  private resetRateLimitsIfNeeded(): void {
    const now = new Date()

    for (const actionType of Object.keys(this.rateLimits) as ActionType[]) {
      if (now >= this.rateLimits[actionType].resetAt) {
        this.rateLimits[actionType].count = 0

        // Set next reset to start of next week
        const nextWeek = new Date(now)
        nextWeek.setDate(now.getDate() + (7 - now.getDay()))
        nextWeek.setHours(0, 0, 0, 0)
        this.rateLimits[actionType].resetAt = nextWeek
      }
    }
  }

  // Memory and cache management

  private async getExistingDecision(tweetId: string): Promise<any> {
    if (!this.memoryAdapter) return null

    try {
      const decision = await this.runtime.getCache(`decision_${tweetId}_${this.agentData.id}`)
      return decision
    } catch (error) {
      logger.debug(`No existing decision found for tweet ${tweetId}`)
      return null
    }
  }

  private async storeDecision(
    tweetId: string,
    actionType: string,
    score: number,
    reasoning: string,
  ): Promise<void> {
    try {
      const decision = { actionType, score, reasoning, decidedAt: new Date() }

      // Cache for 30 days
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      await this.runtime.setCache(`decision_${tweetId}_${this.agentData.id}`, decision, expiresAt)
    } catch (error) {
      logger.error(`Failed to store decision for tweet ${tweetId}:`, error)
    }
  }

  private async loadActionQueue(): Promise<void> {
    try {
      const cacheKey = `action_queue_${this.agentData.id}`
      const cachedQueue = await this.runtime.getCache<ScoredAction[]>(cacheKey)

      if (cachedQueue && Array.isArray(cachedQueue)) {
        this.actionQueue = cachedQueue
        logger.debug(`Loaded ${this.actionQueue.length} actions from queue cache`)
      }
    } catch (error) {
      logger.warn("Failed to load action queue from cache:", error)
    }
  }

  private async saveActionQueue(): Promise<void> {
    try {
      const cacheKey = `action_queue_${this.agentData.id}`

      // Cache for 24 hours
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
      await this.runtime.setCache(cacheKey, this.actionQueue, expiresAt)

      logger.debug(`Saved ${this.actionQueue.length} actions to queue cache`)
    } catch (error) {
      logger.warn("Failed to save action queue to cache:", error)
    }
  }

  private async loadActionTimestamps(): Promise<void> {
    try {
      const cacheKey = `action_timestamps_${this.agentData.id}`
      const cachedTimestamps =
        await this.runtime.getCache<Record<ActionType, string | null>>(cacheKey)

      if (cachedTimestamps) {
        // Convert ISO strings back to Date objects
        for (const actionType of Object.keys(cachedTimestamps) as ActionType[]) {
          const timestamp = cachedTimestamps[actionType]
          this.lastActionTimestamps[actionType] = timestamp ? new Date(timestamp) : null
        }

        const timestampCount = Object.values(this.lastActionTimestamps).filter(
          (t) => t !== null,
        ).length
        logger.debug(`Loaded ${timestampCount} action timestamps from cache`)
      }
    } catch (error) {
      logger.warn("Failed to load action timestamps from cache:", error)
    }
  }

  private async saveActionTimestamps(): Promise<void> {
    try {
      const cacheKey = `action_timestamps_${this.agentData.id}`

      // Convert Date objects to ISO strings for storage
      const timestampsToSave: Record<ActionType, string | null> = {
        like: this.lastActionTimestamps.like?.toISOString() || null,
        reply: this.lastActionTimestamps.reply?.toISOString() || null,
        repost: this.lastActionTimestamps.repost?.toISOString() || null,
        quote: this.lastActionTimestamps.quote?.toISOString() || null,
      }

      // Cache for 30 days
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      await this.runtime.setCache(cacheKey, timestampsToSave, expiresAt)

      const timestampCount = Object.values(timestampsToSave).filter((t) => t !== null).length
      logger.debug(`Saved ${timestampCount} action timestamps to cache`)
    } catch (error) {
      logger.warn("Failed to save action timestamps to cache:", error)
    }
  }

  // Public methods for monitoring
  getStats(): {
    isRunning: boolean
    queueSize: number
    rateLimits: ActionRateLimits
    timePenalties: Record<ActionType, { penalty: number; nextAvailableAt: Date | null }>
  } {
    const timePenalties: Record<ActionType, { penalty: number; nextAvailableAt: Date | null }> = {
      like: { penalty: 0, nextAvailableAt: null },
      reply: { penalty: 0, nextAvailableAt: null },
      repost: { penalty: 0, nextAvailableAt: null },
      quote: { penalty: 0, nextAvailableAt: null },
    }

    // Calculate penalties and next available times for each action type
    for (const actionType of Object.keys(timePenalties) as ActionType[]) {
      const penalty = this.calculateTimePenalty(actionType)
      timePenalties[actionType].penalty = penalty

      // Calculate when this action will next be available (penalty = 0)
      const lastAction = this.lastActionTimestamps[actionType]
      if (lastAction && penalty > 0) {
        const weeklyLimit = this.rateLimits[actionType].limit
        if (weeklyLimit > 0) {
          const weekInMs = 7 * 24 * 60 * 60 * 1000
          const idealInterval = weekInMs / weeklyLimit
          timePenalties[actionType].nextAvailableAt = new Date(lastAction.getTime() + idealInterval)
        }
      }
    }

    return {
      isRunning: this.isRunning,
      queueSize: this.actionQueue.length,
      rateLimits: { ...this.rateLimits },
      timePenalties,
    }
  }

  async triggerProcessing(): Promise<void> {
    if (!this.isRunning) {
      throw new Error("TwitterInteractionClient is not running")
    }

    await this.processUnprocessedTweets()
  }

  async triggerExecution(): Promise<void> {
    if (!this.isRunning) {
      throw new Error("TwitterInteractionClient is not running")
    }

    await this.executeQueuedActions()
  }
}
