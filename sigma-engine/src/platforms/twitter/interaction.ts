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
import { TwitterFetchClient } from "./fetch"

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

interface QuotaBucket {
  daily: number // Daily quota
  weekly: number // Weekly quota
  rollover: number // Rolled over from previous day
  boostHours: number[] // Hours with boosted limits (0-23)
  lastReset: Date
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

// Combined schema for scoring and content generation
const combinedActionSchema = z.object({
  bestAction: z.object({
    type: z.enum(["like", "reply", "repost", "quote", "none"]),
    score: z.number().min(0).max(10),
    reasoning: z.string(),
    content: z.string().optional(), // Content for reply/quote if chosen
  }),
  alternativeActions: z
    .array(
      z.object({
        type: z.enum(["like", "reply", "repost", "quote"]),
        score: z.number().min(0).max(10),
        reasoning: z.string(),
      }),
    )
    .optional(),
  shouldEngage: z.boolean(),
  engagementAnalysis: z.string(),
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
  private fetchClient: TwitterFetchClient

  // Priority queue for actions
  private actionQueue: ScoredAction[] = []

  // Rate limiting tracking
  private rateLimits: ActionRateLimits = {
    like: { count: 0, limit: 0, resetAt: new Date() },
    reply: { count: 0, limit: 0, resetAt: new Date() },
    repost: { count: 0, limit: 0, resetAt: new Date() },
    quote: { count: 0, limit: 0, resetAt: new Date() },
  }

  // Quota bucket system for more flexible limits
  private quotaBuckets: Record<ActionType, QuotaBucket> = {
    like: { daily: 0, weekly: 0, rollover: 0, boostHours: [20, 21, 22], lastReset: new Date() },
    reply: { daily: 0, weekly: 0, rollover: 0, boostHours: [20, 21, 22], lastReset: new Date() },
    repost: { daily: 0, weekly: 0, rollover: 0, boostHours: [20, 21, 22], lastReset: new Date() },
    quote: { daily: 0, weekly: 0, rollover: 0, boostHours: [20, 21, 22], lastReset: new Date() },
  }

  // Time-based action tracking for even distribution
  private lastActionTimestamps: Record<ActionType, Date | null> = {
    like: null,
    reply: null,
    repost: null,
    quote: null,
  }

  private readonly EXECUTION_INTERVAL_MS = 2 * 60 * 1000 // 2 minutes
  private readonly MAX_ACTIONS_PER_PROCESSING = 25 // Increased from 10 for better throughput
  private readonly QUEUE_MAX_SIZE = 100

  // Dynamic processing interval based on action frequencies
  private processingIntervalMs: number = 10 * 60 * 1000 // Default 10 minutes

  constructor(
    agentData: FullTwitterAgent,
    runtime: SigmaRuntime,
    fetchClient: TwitterFetchClient,
    proxyConfig?: AgentProxyConfig,
  ) {
    this.agentData = agentData
    this.settings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.runtime = runtime
    this.fetchClient = fetchClient
  }

  async initialize(): Promise<void> {
    try {
      // Initialize memory system
      this.memoryAdapter = new MemoryAdapter()

      // Calculate dynamic processing interval
      this.calculateProcessingInterval()

      // Initialize rate limits from settings
      this.initializeRateLimits()

      // Initialize quota buckets
      this.initializeQuotaBuckets()

      // Load existing action queue from cache
      await this.loadActionQueue()

      // Load quota bucket state
      await this.loadQuotaBuckets()

      // Load last action timestamps for time-based penalties
      await this.loadActionTimestamps()

      logger.info(
        `TwitterInteractionClient initialized for agent ${this.agentData.id} (${this.credentials.username}) with processing interval ${this.processingIntervalMs / 1000}s`,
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

    // Save quota bucket state
    await this.saveQuotaBuckets()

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
      logger.debug("No actions enabled, using default processing interval")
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

  private initializeQuotaBuckets(): void {
    const now = new Date()
    const startOfDay = new Date(now)
    startOfDay.setHours(0, 0, 0, 0)

    // Calculate daily quotas based on weekly limits
    const actionTypes: ActionType[] = ["like", "reply", "repost", "quote"]

    for (const actionType of actionTypes) {
      const weeklyLimit = this.rateLimits[actionType].limit
      const dailyBase = Math.ceil(weeklyLimit / 7)

      this.quotaBuckets[actionType] = {
        daily: dailyBase,
        weekly: weeklyLimit,
        rollover: 0,
        boostHours: [20, 21, 22], // Peak engagement hours
        lastReset: startOfDay,
      }
    }
  }

  private async processUnprocessedTweets(): Promise<void> {
    if (!this.memoryAdapter) return

    try {
      logger.debug("Triggering fetch client to get fresh tweets")
      await this.fetchClient.triggerFetch()

      // Wait longer for fetch to complete and memories to be saved
      await new Promise((resolve) => setTimeout(resolve, 5000))

      // Find unprocessed tweets from memory
      logger.debug(
        `Searching for memories with agentId: ${this.agentData.id}, action: fetch, platform: twitter, status: pending`,
      )

      let unprocessedTweets = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        action: "fetch",
        platform: "twitter",
        status: "pending",
        tags: ["fetched"],
        limit: this.MAX_ACTIONS_PER_PROCESSING,
        orderBy: "recency",
      })

      logger.info(
        `Memory search returned ${unprocessedTweets.memories.length} tweets with status 'pending'`,
      )

      // If no results, try without tags filter
      if (unprocessedTweets.memories.length === 0) {
        logger.debug("No memories found with tags filter, trying without tags")
        const withoutTags = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          action: "fetch",
          platform: "twitter",
          status: "pending",
          limit: this.MAX_ACTIONS_PER_PROCESSING,
          orderBy: "recency",
        })
        logger.info(`Memory search without tags returned ${withoutTags.memories.length} tweets`)

        // Also check for any fetch memories regardless of status
        const anyFetch = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          action: "fetch",
          platform: "twitter",
          limit: 10,
          orderBy: "recency",
        })
        logger.info(`Found ${anyFetch.memories.length} total fetch memories (any status)`)
        if (anyFetch.memories.length > 0) {
          logger.debug(
            `Sample memory statuses: ${anyFetch.memories
              .slice(0, 3)
              .map((m) => m.status)
              .join(", ")}`,
          )
          logger.debug(
            `Sample memory IDs: ${anyFetch.memories
              .slice(0, 3)
              .map((m) => m.id)
              .join(", ")}`,
          )
        }

        // Use the memories without tags if we found any
        if (withoutTags.memories.length > 0) {
          logger.info("Using memories found without tags filter")
          unprocessedTweets.memories = withoutTags.memories
        }
      }

      // Filter for actually unprocessed tweets (those without a corresponding interaction decision)
      let tweetsToProcess = []
      for (const memory of unprocessedTweets.memories) {
        if (!memory.platformId) {
          logger.debug(`Skipping tweet - no platform ID`)
          continue
        }

        // Check if we've already made a decision about this tweet
        const existingDecision = await this.getExistingDecision(memory.platformId)
        if (!existingDecision) {
          logger.debug(`Adding tweet ${memory.platformId} to processing queue`)
          tweetsToProcess.push(memory)
        } else {
          logger.debug(
            `Skipping tweet ${memory.platformId} - already processed with decision: ${existingDecision.actionType}`,
          )
        }
      }

      if (tweetsToProcess.length === 0) {
        logger.info("No unprocessed tweets found after filtering")
        return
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

    // Pre-filtering to reduce LLM calls
    // Skip low-quality tweets before expensive LLM processing
    if (!this.shouldProcessTweet(tweetText, likes, retweets, replies, username)) {
      logger.debug(`Pre-filtered tweet ${memory.platformId} - low quality signal`)
      await this.storeDecision(memory.platformId, "none", 0, "Pre-filtered: low quality signal")
      return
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

    // Calculate engagement quality score for prioritization
    const engagementScore = this.calculateEngagementScore(tweetData)
    const isHighQuality =
      engagementScore > 0.7 ||
      tweetData.mentions.some((m) => m.username === this.credentials.username)

    // Get character and recent context
    const character = this.agentData.character
    if (!character) {
      logger.error("No character data available")
      return
    }

    // Get relevant memories for context (using 'reply' as default for general interaction context)
    const contextResult = await this.getRelevantContext(tweetData, "reply")

    // Get success patterns for better scoring
    const successPatterns = {
      like: await this.getSuccessPatterns("like"),
      reply: await this.getSuccessPatterns("reply"),
      repost: await this.getSuccessPatterns("repost"),
      quote: await this.getSuccessPatterns("quote"),
    }

    // Score potential actions using LLM
    // Use smaller model for low-engagement tweets to save costs
    const modelSize = isHighQuality ? "large" : "small"
    const actionScores = await this.scoreActionsForTweet(
      tweetData,
      character,
      contextResult.memories,
      contextResult.structuredContext,
      modelSize,
      successPatterns,
    )

    // Implement probabilistic selection with exceptional content override
    let bestAction = actionScores.reduce((best, current) =>
      current.score > best.score ? current : best,
    )

    // Check for exceptional content that bypasses normal limits
    const isExceptionalContent = this.isExceptionalContent(tweetData, bestAction)

    // Queue actions based on probabilistic selection
    for (const action of actionScores) {
      if (action.type === "none") continue

      const threshold = this.getActionThreshold(action.type)
      const shouldQueue = this.shouldQueueAction(action, threshold, isExceptionalContent)

      if (shouldQueue) {
        // Generate content for quote/reply if not already present
        let content = action.content
        if (!content && (action.type === "quote" || action.type === "reply")) {
          if (action.type === "quote") {
            content = await this.generateQuote(tweetData, character, contextResult.memories)
          } else if (action.type === "reply") {
            content = await this.generateReply(tweetData, character, contextResult.memories)
          }
        }

        await this.queueAction({
          id: `${tweetData.id}_${action.type}_${Date.now()}`,
          type: action.type,
          tweetId: tweetData.id!,
          score: action.score,
          reasoning: action.reasoning,
          content: content,
          priority: this.calculatePriority(action.score, tweetData, isExceptionalContent),
          queuedAt: new Date(),
          tweet: tweetData,
        })
      } else {
        const timePenalty = this.calculateTimePenalty(action.type)
        logger.debug(
          `Skipping ${action.type} action for tweet ${tweetData.id} - score ${action.score} vs threshold ${threshold} (time penalty: ${timePenalty})`,
        )
      }
    }

    // Store decision to avoid reprocessing
    bestAction = actionScores.reduce((best, current) =>
      current.score > best.score ? current : best,
    )
    await this.storeDecision(tweetData.id, bestAction.type, bestAction.score, bestAction.reasoning)
  }

  private async scoreActionsForTweet(
    tweet: Tweet,
    character: any,
    contextMemories: Memory[],
    structuredContext?: string[],
    modelSize: "small" | "large" = "small",
    successPatterns?: Record<ActionType, any[]>,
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

      // Use combined scoring and generation for high-quality tweets
      const isHighEngagement =
        (tweet.likes || 0) > 100 ||
        (tweet.retweets || 0) > 50 ||
        tweet.mentions.some((m) => m.username === this.credentials.username)

      if (isHighEngagement || modelSize === "large") {
        // For high-quality tweets, use combined approach
        const combinedPrompt = `You are ${character.name}, deciding how to engage with a Twitter post.

<character>
<bio>${bioText}</bio>
<style>${styleText}</style>
<topics>${character.topics?.join(", ") || ""}</topics>
<adjectives>${character.adjectives?.join(", ") || ""}</adjectives>
<reply_examples>${
          character.messageExamples
            ?.flat()
            .filter((ex: any) => ex.content?.text)
            .slice(0, 2)
            .map((ex: any) => ex.content.text)
            .join("\n") || ""
        }</reply_examples>
<post_examples>${character.postExamples?.slice(0, 2).join("\n") || ""}</post_examples>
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
Analyze this tweet and decide the BEST action to take. Consider all options:
1. Like: Simple appreciation (minimal effort)
2. Reply: Add value with a thoughtful response
3. Repost: Share with your audience
4. Quote: Add your perspective
5. None: Skip this tweet

Provide:
- The best action with score (1-10) and reasoning
- If best action is reply/quote, include the actual content (max 280 chars)
- Brief analysis of why you should/shouldn't engage
- Alternative actions with scores (optional)

Be authentic to your character. Quality over quantity.
</task>`

        const combinedResponse = await callLLM<z.infer<typeof combinedActionSchema>>(
          combinedPrompt,
          {
            apiKey: ANTHROPIC_KEY,
            provider: "anthropic",
            modelSize: "large",
            maxTokens: 2000,
            temperature: 0.8,
            zodSchema: combinedActionSchema,
          },
        )

        if (!combinedResponse?.bestAction) {
          logger.warn("Invalid response from combined LLM")
          return [{ type: "none", score: 0, reasoning: "Failed to analyze" }]
        }

        // Return best action and alternatives
        const actions = [combinedResponse.bestAction]
        if (combinedResponse.alternativeActions) {
          actions.push(...combinedResponse.alternativeActions)
        }
        return actions
      } else {
        // For lower quality tweets, use original simple scoring
        const response = await callLLM<z.infer<typeof actionScoringSchema>>(prompt, {
          apiKey: ANTHROPIC_KEY,
          provider: "anthropic",
          modelSize: modelSize,
          maxTokens: 1500,
          temperature: 0.7,
          zodSchema: actionScoringSchema,
        })

        if (!response?.actions) {
          logger.warn("Invalid response from action scoring LLM")
          return [{ type: "none", score: 0, reasoning: "Failed to score actions" }]
        }

        // Apply pattern-based adjustments
        const adjustedActions = response.actions.map((action) => {
          if (action.type === "none") return action

          const patterns = successPatterns?.[action.type as ActionType] || []
          if (patterns.length > 0) {
            // Calculate similarity to successful patterns
            const similarity = this.calculatePatternSimilarity(tweet, patterns)
            const adjustment = similarity * 0.5 // Up to 0.5 point boost

            return {
              ...action,
              score: Math.min(10, action.score + adjustment),
              reasoning: action.reasoning + (adjustment > 0.2 ? " (pattern match)" : ""),
            }
          }

          return action
        })

        return adjustedActions
      }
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
      // Store execution result for learning
      const executionKey = `execution_${memoryId}`
      const executionRecord = {
        memoryId,
        actionId,
        executed,
        executedAt: new Date(),
        executionData,
      }

      await this.runtime.setCache(
        executionKey,
        executionRecord,
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      )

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
    // More lenient timing to allow for better action distribution
    const halfInterval = idealInterval / 2

    if (timeSinceAction < halfInterval) {
      // Only disable for first half of interval
      const progress = timeSinceAction / halfInterval
      if (progress < 0.5) {
        return 4 // Heavy penalty for first quarter of interval
      } else {
        return 2 // Medium penalty for second quarter
      }
    } else if (timeSinceAction < idealInterval) {
      return 1 // Light penalty for third and fourth quarter
    } else {
      return 0 // No penalty after full interval has passed
    }
  }

  private calculatePriority(score: number, tweet: Tweet, isExceptional: boolean = false): number {
    let priority = score

    // Exceptional content gets major boost
    if (isExceptional) {
      priority += 5
    }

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
    // Reset rate limits if needed
    this.resetRateLimitsIfNeeded()

    // Find next executable action
    let executedAny = false

    // If we have queued actions, try to execute one
    if (this.actionQueue.length > 0) {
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
                    result,
                  )
                }

                // Track successful action patterns
                await this.trackSuccessfulAction(action, result)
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
    }

    // If no action was executed but we have queued actions, force the best one
    if (!executedAny && this.actionQueue.length > 0) {
      logger.info("No action executed this interval, forcing best available action")

      // Find the best action we can execute
      let bestAction: ScoredAction | null = null
      let bestActionIndex = -1

      for (let i = 0; i < this.actionQueue.length; i++) {
        const action = this.actionQueue[i]
        const controlState = this.getActionControlState(action.type)

        // Skip disabled actions
        if (controlState === "disabled") continue

        // Check if we have any budget left for this action type
        if (this.getRemainingActions(action.type) > 0) {
          if (!bestAction || action.priority > bestAction.priority) {
            bestAction = action
            bestActionIndex = i
          }
        }
      }

      // Execute the best action regardless of time penalties
      if (bestAction && bestActionIndex >= 0) {
        try {
          logger.info(`Forcing ${bestAction.type} action with priority ${bestAction.priority}`)

          switch (this.getActionControlState(bestAction.type)) {
            case "auto":
              const result = await this.sendAction(this.scoredActionToTwitterAction(bestAction))
              const autoActionResult = await db
                .insert(actionsTable)
                .values({
                  agentId: this.agentData.id,
                  client: "twitter",
                  type: bestAction.type,
                  status: "approved",
                  data: this.scoredActionToTwitterAction(bestAction, result),
                })
                .returning({ id: actionsTable.id })

              await this.updateMetrics(bestAction.type)

              if (bestAction.memoryId) {
                await this.updateActionMemoryAsExecuted(
                  bestAction.memoryId,
                  autoActionResult[0].id,
                  true,
                  result,
                )
              }

              await this.trackSuccessfulAction(bestAction, result)
              break

            case "approval":
              const pendingActionResult = await db
                .insert(actionsTable)
                .values({
                  agentId: this.agentData.id,
                  client: "twitter",
                  type: bestAction.type,
                  status: "pending",
                  data: this.scoredActionToTwitterAction(bestAction),
                })
                .returning({ id: actionsTable.id })

              if (bestAction.memoryId) {
                await this.runtime.setCache(
                  `action_memory_${pendingActionResult[0].id}`,
                  bestAction.memoryId,
                  new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                )
              }
              break
          }

          this.actionQueue.splice(bestActionIndex, 1)
          this.rateLimits[bestAction.type].count++
          this.lastActionTimestamps[bestAction.type] = new Date()
          executedAny = true
        } catch (error) {
          logger.error(`Failed to force execute ${bestAction.type} action:`, error)
          this.actionQueue.splice(bestActionIndex, 1)
        }
      } else {
        logger.warn("No executable actions available to force")
      }
    }

    if (executedAny) {
      await this.saveActionQueue()
      await this.saveActionTimestamps()
      await this.saveQuotaBuckets()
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
      like: agentMetricsTable.likesSentCount,
      reply: agentMetricsTable.repliesSentCount,
      repost: agentMetricsTable.repostsSentCount,
      quote: agentMetricsTable.quotesSentCount,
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
          [typeMap[actionType]]: sql`excluded.${sql.identifier(sqlTypeMap[actionType])} + 1`,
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

  private shouldProcessTweet(
    text: string,
    likes: number,
    retweets: number,
    replies: number,
    username: string,
  ): boolean {
    // Skip very short tweets (likely spam or low-effort)
    if (text.length < 20) return false

    // Skip tweets with only links or mentions
    const textWithoutMentions = text.replace(/@\w+/g, "").trim()
    const textWithoutLinks = textWithoutMentions.replace(/https?:\/\/[^\s]+/g, "").trim()
    if (textWithoutLinks.length < 15) return false

    // Calculate engagement ratio
    const totalEngagement = likes + retweets + replies

    // Always process tweets that mention us
    if (text.includes(`@${this.credentials.username}`)) return true

    // Always process tweets from high-engagement accounts (likely quality content)
    if (totalEngagement > 100) return true

    // Filter based on character topics if available
    const character = this.agentData.character
    if (character?.topics && character.topics.length > 0) {
      const lowerText = text.toLowerCase()
      const hasRelevantTopic = character.topics.some((topic: string) =>
        lowerText.includes(topic.toLowerCase()),
      )
      if (hasRelevantTopic) return true
    }

    // Filter out likely spam patterns
    const spamPatterns = [
      /follow\s+for\s+follow/i,
      /check\s+out\s+my/i,
      /link\s+in\s+bio/i,
      /dm\s+for/i,
      /giveaway/i,
      /🚀{3,}/, // Excessive rocket emojis
      /💰{3,}/, // Excessive money emojis
    ]

    if (spamPatterns.some((pattern) => pattern.test(text))) return false

    // Process tweets with moderate engagement or length
    if (totalEngagement > 10 || text.length > 100) return true

    // Skip everything else
    return false
  }

  private calculateEngagementScore(tweet: Tweet): number {
    const likes = tweet.likes || 0
    const retweets = tweet.retweets || 0
    const replies = tweet.replies || 0

    // Normalize engagement metrics (log scale to handle viral tweets)
    const engagementTotal = likes + retweets * 2 + replies * 3 // Weight replies higher
    const normalizedEngagement = Math.log10(engagementTotal + 1) / 5 // Normalize to 0-1 range

    // Factor in recency (newer tweets get slight boost)
    const ageInHours = tweet.timestamp ? (Date.now() - tweet.timestamp) / (1000 * 60 * 60) : 24
    const recencyScore = Math.max(0, 1 - ageInHours / 48) // 48 hour decay

    // Factor in media presence (tweets with media tend to be higher quality)
    const hasMedia = tweet.photos.length > 0 || tweet.videos.length > 0 ? 0.1 : 0

    // Combine scores
    return Math.min(1, normalizedEngagement * 0.7 + recencyScore * 0.2 + hasMedia)
  }

  private isExceptionalContent(tweet: Tweet, bestAction: any): boolean {
    // Direct mentions are always exceptional
    if (tweet.mentions.some((m) => m.username === this.credentials.username)) {
      return true
    }

    // Very high engagement relative to follower count
    const engagementRatio = (tweet.likes || 0) / Math.max(1, tweet.userFollowers || 1)
    if (engagementRatio > 0.1 && (tweet.likes || 0) > 500) {
      return true
    }

    // Trending topics relevant to character
    const character = this.agentData.character
    if (character?.topics && bestAction.score >= 8) {
      const tweetLower = tweet.text?.toLowerCase() || ""
      const topicMatches = character.topics.filter((topic: string) =>
        tweetLower.includes(topic.toLowerCase()),
      ).length
      if (topicMatches >= 2) return true
    }

    // Very high action score with strong reasoning
    if (bestAction.score >= 9 && bestAction.reasoning?.includes("perfect")) {
      return true
    }

    return false
  }

  private shouldQueueAction(action: any, threshold: number, isExceptional: boolean): boolean {
    // Exceptional content always gets queued if score > 6
    if (isExceptional && action.score >= 6) {
      return true
    }

    // Regular threshold check
    if (action.score >= threshold) {
      return true
    }

    // Probabilistic selection for scores close to threshold
    const gap = threshold - action.score
    if (gap <= 2) {
      // Linear probability: gap=0 -> 100%, gap=1 -> 50%, gap=2 -> 0%
      const probability = Math.max(0, (2 - gap) / 2)
      const random = Math.random()

      if (random < probability) {
        logger.debug(
          `Probabilistic selection: ${action.type} with score ${action.score} ` +
            `(${Math.round(probability * 100)}% chance) - selected`,
        )
        return true
      }
    }

    return false
  }

  private canExecuteAction(actionType: ActionType): boolean {
    if (this.getActionControlState(actionType) === "disabled") {
      return false
    }

    // Check quota bucket system
    this.updateQuotaBuckets()
    const bucket = this.quotaBuckets[actionType]
    const now = new Date()
    const currentHour = now.getHours()

    // Calculate available quota
    const isBoostHour = bucket.boostHours.includes(currentHour)
    const boostMultiplier = isBoostHour ? 1.5 : 1.0
    const dailyAvailable = (bucket.daily + bucket.rollover) * boostMultiplier

    // Get today's usage
    const todayUsage = this.getTodayUsage(actionType)

    return todayUsage < dailyAvailable && this.getRemainingActions(actionType) > 0
  }

  private getTodayUsage(actionType: ActionType): number {
    // This would need to track daily usage separately
    // For now, estimate based on weekly usage and days passed
    const now = new Date()
    const weekStart = new Date(this.rateLimits[actionType].resetAt)
    weekStart.setDate(weekStart.getDate() - 7)

    const daysPassed = Math.max(
      1,
      Math.ceil((now.getTime() - weekStart.getTime()) / (24 * 60 * 60 * 1000)),
    )
    const avgDailyUsage = this.rateLimits[actionType].count / daysPassed

    // Rough estimate - in production you'd track this properly
    return Math.min(avgDailyUsage, this.rateLimits[actionType].count)
  }

  private updateQuotaBuckets(): void {
    const now = new Date()
    const actionTypes: ActionType[] = ["like", "reply", "repost", "quote"]

    for (const actionType of actionTypes) {
      const bucket = this.quotaBuckets[actionType]
      const daysSinceReset = Math.floor(
        (now.getTime() - bucket.lastReset.getTime()) / (24 * 60 * 60 * 1000),
      )

      if (daysSinceReset >= 1) {
        // Calculate rollover (max 20% of daily quota)
        const todayUsage = this.getTodayUsage(actionType)
        const unused = Math.max(0, bucket.daily - todayUsage)
        const maxRollover = Math.ceil(bucket.daily * 0.2)

        bucket.rollover = Math.min(unused, maxRollover)
        bucket.lastReset = new Date(now)
        bucket.lastReset.setHours(0, 0, 0, 0)

        logger.debug(
          `Reset quota bucket for ${actionType}: daily=${bucket.daily}, rollover=${bucket.rollover}`,
        )
      }
    }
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

      // Also update the memory status to "executed" to mark it as processed
      if (this.memoryAdapter) {
        const memories = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          action: "fetch",
          platform: "twitter",
          platformId: tweetId,
          status: "pending",
          limit: 1,
        })

        if (memories.memories.length > 0) {
          const memory = memories.memories[0]
          await this.memoryAdapter.updateMemory(memory.id, this.agentData.id, {
            status: "executed",
            executedAt: new Date(),
          })
          logger.debug(`Updated memory ${memory.id} status to executed for tweet ${tweetId}`)
        }
      }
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

  private async loadQuotaBuckets(): Promise<void> {
    try {
      const cacheKey = `quota_buckets_${this.agentData.id}`
      const cached = await this.runtime.getCache<Record<ActionType, QuotaBucket>>(cacheKey)

      if (cached) {
        // Convert dates from strings
        for (const actionType of Object.keys(cached) as ActionType[]) {
          cached[actionType].lastReset = new Date(cached[actionType].lastReset)
        }
        this.quotaBuckets = cached
        logger.debug("Loaded quota buckets from cache")
      }
    } catch (error) {
      logger.warn("Failed to load quota buckets:", error)
    }
  }

  private async saveQuotaBuckets(): Promise<void> {
    try {
      const cacheKey = `quota_buckets_${this.agentData.id}`
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

      await this.runtime.setCache(cacheKey, this.quotaBuckets, expiresAt)
      logger.debug("Saved quota buckets to cache")
    } catch (error) {
      logger.warn("Failed to save quota buckets:", error)
    }
  }

  /**
   * Track successful actions to learn patterns
   */
  private async trackSuccessfulAction(
    action: ScoredAction,
    result: TwitterSuccessData,
  ): Promise<void> {
    try {
      const trackingKey = `success_pattern_${this.agentData.id}_${action.type}`
      const existingPatterns = (await this.runtime.getCache<any[]>(trackingKey)) || []

      // Create pattern record
      const pattern = {
        actionType: action.type,
        score: action.score,
        tweetCharacteristics: {
          length: action.tweet.text?.length || 0,
          hasMedia: action.tweet.photos.length > 0 || action.tweet.videos.length > 0,
          hasHashtags: action.tweet.hashtags.length > 0,
          hasMentions: action.tweet.mentions.length > 0,
          engagementRatio: (action.tweet.likes || 0) / Math.max(1, action.tweet.userFollowers || 1),
          topics: this.extractTopicMatches(action.tweet.text || ""),
        },
        timing: {
          hour: new Date().getHours(),
          dayOfWeek: new Date().getDay(),
          timeSinceLastAction: this.lastActionTimestamps[action.type]
            ? Date.now() - this.lastActionTimestamps[action.type]!.getTime()
            : null,
        },
        executedAt: new Date(),
        resultId: result.tweetId,
      }

      // Keep last 100 patterns
      existingPatterns.push(pattern)
      if (existingPatterns.length > 100) {
        existingPatterns.shift()
      }

      await this.runtime.setCache(
        trackingKey,
        existingPatterns,
        new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
      )

      logger.debug(`Tracked successful ${action.type} pattern`)
    } catch (error) {
      logger.warn("Failed to track successful action:", error)
    }
  }

  private extractTopicMatches(text: string): string[] {
    const character = this.agentData.character
    if (!character?.topics) return []

    const textLower = text.toLowerCase()
    return character.topics.filter((topic: string) => textLower.includes(topic.toLowerCase()))
  }

  /**
   * Get success patterns to inform scoring
   */
  private async getSuccessPatterns(actionType: ActionType): Promise<any[]> {
    try {
      const trackingKey = `success_pattern_${this.agentData.id}_${actionType}`
      return (await this.runtime.getCache<any[]>(trackingKey)) || []
    } catch (error) {
      logger.warn("Failed to get success patterns:", error)
      return []
    }
  }

  /**
   * Calculate similarity between tweet and successful patterns
   */
  private calculatePatternSimilarity(tweet: Tweet, patterns: any[]): number {
    if (patterns.length === 0) return 0

    const currentHour = new Date().getHours()
    const currentDay = new Date().getDay()

    // Calculate features of current tweet
    const tweetFeatures = {
      length: tweet.text?.length || 0,
      hasMedia: tweet.photos.length > 0 || tweet.videos.length > 0,
      hasHashtags: tweet.hashtags.length > 0,
      hasMentions: tweet.mentions.length > 0,
      engagementRatio: (tweet.likes || 0) / Math.max(1, tweet.userFollowers || 1),
      topics: this.extractTopicMatches(tweet.text || ""),
    }

    // Calculate similarity scores
    const similarities = patterns.slice(-20).map((pattern) => {
      // Use last 20 patterns
      let score = 0
      let weight = 0

      // Text length similarity (normalized)
      const lengthDiff = Math.abs(pattern.tweetCharacteristics.length - tweetFeatures.length) / 280
      score += (1 - lengthDiff) * 0.1
      weight += 0.1

      // Media presence match
      if (pattern.tweetCharacteristics.hasMedia === tweetFeatures.hasMedia) {
        score += 0.15
      }
      weight += 0.15

      // Engagement ratio similarity
      const engagementDiff = Math.abs(
        pattern.tweetCharacteristics.engagementRatio - tweetFeatures.engagementRatio,
      )
      score += (1 - Math.min(1, engagementDiff * 10)) * 0.2
      weight += 0.2

      // Topic overlap
      const topicOverlap = tweetFeatures.topics.filter((t) =>
        pattern.tweetCharacteristics.topics.includes(t),
      ).length
      if (pattern.tweetCharacteristics.topics.length > 0) {
        score += (topicOverlap / pattern.tweetCharacteristics.topics.length) * 0.3
        weight += 0.3
      }

      // Time similarity (boost for similar hours)
      const hourDiff = Math.abs(pattern.timing.hour - currentHour)
      const minHourDiff = Math.min(hourDiff, 24 - hourDiff) // Handle wrap-around
      score += (1 - minHourDiff / 12) * 0.15
      weight += 0.15

      // Day of week match
      if (pattern.timing.dayOfWeek === currentDay) {
        score += 0.1
      }
      weight += 0.1

      return score / weight // Normalize by total weight
    })

    // Return average similarity, with recent patterns weighted higher
    const weightedSum = similarities.reduce((sum, sim, idx) => {
      const recencyWeight = (idx + 1) / similarities.length // More recent = higher weight
      return sum + sim * recencyWeight
    }, 0)

    const totalWeight = similarities.reduce((sum, _, idx) => {
      return sum + (idx + 1) / similarities.length
    }, 0)

    return totalWeight > 0 ? weightedSum / totalWeight : 0
  }
}
