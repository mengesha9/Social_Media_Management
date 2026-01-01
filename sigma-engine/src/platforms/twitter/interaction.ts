import {
  actionsTable,
  agentMetricsTable,
  agentUserLogsTable,
  and,
  db,
  desc,
  eq,
  gte,
  PostVariation,
  sql,
  Tweet,
  TwitterAction,
  TwitterActionData,
  TwitterAgentSettings,
  TwitterCredentials,
  TwitterQuoteData,
  TwitterReplyData,
  TwitterSuccessData,
} from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { z } from "zod"
import { CONFIG } from "../../config"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import {
  buildRelevanceProfileFromAgent,
  evaluateCandidateRelevance,
  PersonaRelevanceProfile,
} from "../../engagement/relevanceGate"
import { ANTHROPIC_KEY } from "../../index"
import { BaseMemoryContext } from "../../memory/context-types"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { Memory } from "../../memory/types"
import { actionClassificationService } from "../../services/ActionClassificationService"
import { NotificationService } from "../../services/notification-service"
import { FullTwitterAgent } from "../../types/agent"
import { getActiveDailyTopics } from "../../utils/dailyTopics"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { TwitterClient } from "./client"
import { TwitterFetchClient } from "./fetch"
import { buildEnhancedReplyGenerationPromptV3 } from "./replyGenerationPromptV3"
import {
  formatTweetForPrompt,
  sendLikeToTwitter,
  sendQuoteToTwitter,
  sendReplyToTwitter,
  sendRepostToTwitter,
} from "./utils"

type ActionType = "like" | "reply" | "repost" | "quote"

interface ScoredAction {
  id: string
  type: ActionType
  tweetId: string
  score: number
  reasoning: string
  content?: string // For replies and quotes
  variations?: PostVariation[] // For reply/quote variations
  originalVersion?: PostVariation // For reply/quote original version
  thought?: string // For reply/quote thought process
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

// Batch processing schema for multiple tweets
const batchActionSchema = z.object({
  tweetAnalyses: z.array(
    z.object({
      tweetIndex: z.number(),
      bestAction: z.object({
        type: z.enum(["like", "reply", "repost", "quote", "none"]),
        score: z.number().min(0).max(10),
        reasoning: z.string(),
        content: z.string().optional(), // Content for reply/quote if chosen
      }),
      shouldEngage: z.boolean(),
      qualityAssessment: z.string(),
    }),
  ),
  overallBatchAssessment: z.string(),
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

const replyVariationsSchema = z.object({
  variations: z.array(
    z.object({
      reply: z.string(),
      reasoning: z.string(),
      tone: z.string(),
      style: z.string().optional(),
      objectives: z.array(z.string()).optional(),
      lengthType: z.enum(["shorter", "standard", "longer"]).optional(),
    }),
  ),
})

const quoteVariationsSchema = z.object({
  variations: z.array(
    z.object({
      quote: z.string(),
      reasoning: z.string(),
      perspective: z.string(),
      style: z.string().optional(),
      objectives: z.array(z.string()).optional(),
      lengthType: z.enum(["shorter", "standard", "longer"]).optional(),
    }),
  ),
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
  private notificationService: NotificationService

  // Priority queue for actions
  private actionQueue: ScoredAction[] = []

  // Rate limiting tracking
  private rateLimits: ActionRateLimits = {
    like: { count: 0, limit: 0, resetAt: new Date() },
    reply: { count: 0, limit: 0, resetAt: new Date() },
    repost: { count: 0, limit: 0, resetAt: new Date() },
    quote: { count: 0, limit: 0, resetAt: new Date() },
  }

  // Development environment protection
  private lastDevProcessingTime = 0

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

  private relevanceProfile: PersonaRelevanceProfile | null = null

  // Company/Brand filtering configuration
  private readonly BRAND_FILTER_CONFIG = {
    // Engagement threshold above which we check for institutional language
    HIGH_ENGAGEMENT_THRESHOLD: 500,
    LIKES_THRESHOLD: 100,
    RETWEETS_THRESHOLD: 50,
    // Whether to enable company/brand filtering (set to false to disable)
    ENABLED: true,
    // Override filter for mentions (if true, always process tweets that mention us)
    ALLOW_MENTIONS_OVERRIDE: true,
  }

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
    this.notificationService = new NotificationService()
  }

  private ensureRelevanceProfile(): PersonaRelevanceProfile {
    if (this.relevanceProfile) {
      return this.relevanceProfile
    }

    this.relevanceProfile = buildRelevanceProfileFromAgent(this.agentData, {
      platformOverride: "twitter",
      accountHandles: {
        twitter: this.credentials?.username ?? null,
      },
    })

    logger.info("[RelevanceGate][Twitter] Relevance profile initialized", {
      agentId: this.agentData.id,
      minThemeMatches: this.relevanceProfile.minThemeMatches,
      minKeywordHits: this.relevanceProfile.minKeywordHits,
      allowTerms: this.relevanceProfile.allowTerms.slice(0, 10),
      blockTerms: this.relevanceProfile.blockTerms.slice(0, 10),
    })

    return this.relevanceProfile
  }

  async initialize(): Promise<void> {
    try {
      // Initialize memory system
      this.memoryAdapter = new MemoryAdapter()

      // Calculate dynamic processing interval
      this.calculateProcessingInterval()

      // Initialize rate limits from settings and database
      await this.initializeRateLimits()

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
    logger.info("🚀 TwitterInteractionClient.start() called")

    if (this.isRunning) {
      logger.warn("TwitterInteractionClient is already running")
      return
    }

    try {
      this.isRunning = true
      logger.info(
        `Starting TwitterInteractionClient with ${this.EXECUTION_INTERVAL_MS / 1000}s execution interval and ${this.processingIntervalMs / 1000}s processing interval...`,
      )
      logger.info(
        `Max actions per cycle: ${this.MAX_ACTIONS_PER_PROCESSING}, Action thresholds: like=${CONFIG.twitter.actionThresholds.like}, reply=${CONFIG.twitter.actionThresholds.reply}, repost=${CONFIG.twitter.actionThresholds.repost}`,
      )

      // Set up periodic processing
      logger.info(`Setting up processing interval: ${this.processingIntervalMs}ms`)
      this.processingInterval = setInterval(async () => {
        try {
          logger.info("🔄 Processing unprocessed tweets for interactions...")
          await this.processUnprocessedTweets()
        } catch (error) {
          logger.error("Error during scheduled tweet processing:", error)
        }
      }, this.processingIntervalMs)

      // Set up periodic action execution
      logger.info(`Setting up execution interval: ${this.EXECUTION_INTERVAL_MS}ms`)
      this.executionInterval = setInterval(async () => {
        try {
          logger.info("⚡ Executing queued actions...")
          await this.executeQueuedActions()
        } catch (error) {
          logger.error("Error during scheduled action execution:", error)
        }
      }, this.EXECUTION_INTERVAL_MS)

      logger.info("✅ TwitterInteractionClient started successfully with both intervals active")

      // Trigger initial processing after a short delay
      setTimeout(async () => {
        try {
          logger.info("🔄 Initial processing of unprocessed tweets...")
          await this.processUnprocessedTweets()
        } catch (error) {
          logger.error("Error during initial tweet processing:", error)
        }
      }, 5000) // 5 second delay to let timeline fetch populate some data
    } catch (error) {
      logger.error("Failed to start TwitterInteractionClient:", error)
      throw error
    }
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

  private async initializeRateLimits(): Promise<void> {
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - now.getDay()) // Start of current week (Sunday)
    weekStart.setHours(0, 0, 0, 0)

    const nextWeek = new Date(weekStart)
    nextWeek.setDate(weekStart.getDate() + 7)

    try {
      // Query database for actual action counts this week
      const weeklyActions = await db
        .select({
          type: actionsTable.type,
          count: sql<number>`count(*)::int`,
        })
        .from(actionsTable)
        .where(
          and(
            eq(actionsTable.agentId, this.agentData.id),
            eq(actionsTable.client, "twitter"),
            gte(actionsTable.createdAt, weekStart),
            eq(actionsTable.status, "approved"),
          ),
        )
        .groupBy(actionsTable.type)

      // Convert query results to a map for easy lookup
      const countMap = new Map<string, number>(weeklyActions.map((row) => [row.type, row.count]))

      // Initialize rate limits with actual counts from database
      this.rateLimits = {
        like: {
          count: countMap.get("like") || 0,
          limit: this.settings.maxLikesPerWeek,
          resetAt: nextWeek,
        },
        reply: {
          count: countMap.get("reply") || 0,
          limit: this.settings.maxRepliesPerWeek,
          resetAt: nextWeek,
        },
        repost: {
          count: countMap.get("repost") || 0,
          limit: this.settings.maxRepostsPerWeek,
          resetAt: nextWeek,
        },
        quote: {
          count: countMap.get("quote") || 0,
          limit: this.settings.maxQuotesPerWeek,
          resetAt: nextWeek,
        },
      }

      logger.info("Twitter rate limits initialized from database", {
        agentId: this.agentData.id,
        weekStart: weekStart.toISOString(),
        counts: {
          like: `${this.rateLimits.like.count}/${this.rateLimits.like.limit}`,
          reply: `${this.rateLimits.reply.count}/${this.rateLimits.reply.limit}`,
          repost: `${this.rateLimits.repost.count}/${this.rateLimits.repost.limit}`,
          quote: `${this.rateLimits.quote.count}/${this.rateLimits.quote.limit}`,
        },
      })
    } catch (error) {
      // If database query fails, fall back to starting at 0 (safe fallback)
      logger.error("Failed to load rate limits from database, starting at 0", {
        agentId: this.agentData.id,
        error: error instanceof Error ? error.message : String(error),
      })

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

    // Development environment protection
    if (CONFIG.development.skipLLMProcessing) {
      logger.info("🔧 Development mode: Skipping LLM processing to save tokens")

      // Still show what batch processing would look like for visibility
      const unprocessedTweets = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        action: "fetch",
        platform: "twitter",
        status: "pending",
        limit: 50,
      })

      if (unprocessedTweets.memories.length > 0) {
        const batchSize = 6
        const batches = Math.ceil(unprocessedTweets.memories.length / batchSize)
        logger.info(
          `📊 [DEV-PREVIEW] Would process ${unprocessedTweets.memories.length} tweets in ${batches} batches of max ${batchSize} (saving ~${Math.round(unprocessedTweets.memories.length * 300)} tokens)`,
        )

        // Update tweet processing status to prevent accumulation (mark as processed)
        for (const memory of unprocessedTweets.memories) {
          if (memory.id) {
            await this.memoryAdapter.updateMemory(memory.id, this.agentData.id, {
              status: "executed",
            })
          }
        }
      }

      return
    }

    // Add development cooldown check
    if (process.env.NODE_ENV === "development") {
      const timeSinceLastProcessing = Date.now() - this.lastDevProcessingTime
      if (timeSinceLastProcessing < CONFIG.development.devProcessingCooldown) {
        const remainingSeconds = Math.ceil(
          (CONFIG.development.devProcessingCooldown - timeSinceLastProcessing) / 1000,
        )
        logger.info(`🔧 Development cooldown: ${remainingSeconds}s remaining until next processing`)
        return
      }
      this.lastDevProcessingTime = Date.now()
    }

    try {
      logger.debug("Triggering fetch client to get fresh tweets")
      await this.fetchClient.triggerFetch()

      // Wait longer for fetch to complete and memories to be saved
      await new Promise((resolve) => setTimeout(resolve, 5000))

      // Find unprocessed tweets from memory
      logger.info(
        `🔍 Searching for memories with agentId: ${this.agentData.id}, action: fetch, platform: twitter, status: pending`,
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
        `🔍 Found ${unprocessedTweets.memories.length} unprocessed tweets from timeline fetching`,
      )

      // Log details about the tweets found
      if (unprocessedTweets.memories.length > 0) {
        unprocessedTweets.memories.slice(0, 3).forEach((memory, index) => {
          logger.info(`📋 Tweet ${index + 1}: ${memory.content?.substring(0, 100)}...`)
        })
        if (unprocessedTweets.memories.length > 3) {
          logger.info(`📋 ... and ${unprocessedTweets.memories.length - 3} more tweets`)
        }
      }

      // If no results, try without tags filter
      if (unprocessedTweets.memories.length === 0) {
        logger.info("❌ No memories found with tags filter, trying without tags...")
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

      logger.info(`Processing ${tweetsToProcess.length} unprocessed tweets using batch processing`)

      // Convert memories to tweet data for batch processing
      const tweetsData = []
      for (const memory of tweetsToProcess) {
        const tweetData = this.convertMemoryToTweet(memory)
        if (tweetData) {
          tweetsData.push({ tweet: tweetData, memory })
        }
      }

      if (tweetsData.length === 0) {
        logger.info("No valid tweet data after conversion")
        return
      }

      const filteredTweets = this.smartPreFilter(tweetsData)
      const filteredCount = tweetsData.length - filteredTweets.length
      if (filteredCount > 0) {
        logger.info(
          `Pre-filtered ${filteredCount} tweets, processing ${filteredTweets.length} tweets`,
        )

        for (const tweetData of tweetsData) {
          if (!filteredTweets.includes(tweetData)) {
            const allowedLanguages = this.settings.allowedLanguages || ["en"]
            const tweetLang = tweetData.tweet.language?.toLowerCase()
            let reason = "Pre-filtered: low quality/spam"

            if (tweetLang && !allowedLanguages.includes(tweetLang)) {
              reason = `Pre-filtered: language not allowed`
            } else if (
              !tweetData.tweet.language &&
              !this.isTextInAllowedLanguage(tweetData.tweet.text || "", allowedLanguages)
            ) {
              reason = `Pre-filtered: language not allowed`
            }

            await this.storeDecision(tweetData.memory.platformId!, "none", 0, reason)
          }
        }
      }

      if (filteredTweets.length === 0) {
        logger.info("All tweets were pre-filtered")
        return
      }

      // Get character data for batch processing
      const character = this.agentData.character
      if (!character) {
        logger.error("No character data available for batch processing")
        return
      }

      // Process tweets in batches of 5-8 to stay within token limits
      const batchSize = 6
      const batches = []
      for (let i = 0; i < filteredTweets.length; i += batchSize) {
        batches.push(filteredTweets.slice(i, i + batchSize))
      }

      logger.info(
        `🔄 BATCH PROCESSING: Processing ${filteredTweets.length} tweets in ${batches.length} batches of max ${batchSize} (saving ~${Math.round(filteredTweets.length * 300)} tokens vs individual processing)`,
      )

      // Process each batch
      for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
        const batch = batches[batchIndex]
        try {
          // Determine model size based on engagement levels
          const hasHighEngagement = batch.some(
            ({ tweet }) => (tweet.likes || 0) > 50 || (tweet.retweets || 0) > 20,
          )
          const modelSize = hasHighEngagement ? "large" : "small"

          logger.info(
            `📦 BATCH ${batchIndex + 1}/${batches.length}: Processing ${batch.length} tweets together (${modelSize} model)`,
          )

          // Process batch
          const batchResults = await this.batchScoreActionsForTweets(batch, character, modelSize)

          // Store results and queue actions
          for (const result of batchResults) {
            const { actions, memory } = result

            if (actions && actions.length > 0) {
              const bestAction = actions[0]

              // Store decision
              await this.storeDecision(
                memory.platformId!,
                bestAction.type,
                bestAction.score,
                bestAction.reasoning,
              )

              // Queue action if score meets threshold
              const threshold = CONFIG.twitter.actionThresholds[bestAction.type as ActionType] || 5
              if (bestAction.score >= threshold && bestAction.type !== "none") {
                const tweetData = batch.find((b) => b.memory === memory)?.tweet
                if (tweetData && tweetData.id) {
                  // Check if daily topics are active to log this information
                  const activeDailyTopics = getActiveDailyTopics(character.dailyTopics as any)
                  const hasDailyTopics = activeDailyTopics !== null && activeDailyTopics.length > 0

                  logger.info(
                    `🎯 ACTION QUEUED ${hasDailyTopics ? "[WITH DAILY TOPICS]" : "[NO DAILY TOPICS]"}: ${bestAction.type.toUpperCase()} (score: ${bestAction.score})`,
                  )
                  logger.info(
                    `   📝 Tweet: @${tweetData.username}: "${tweetData.text?.substring(0, 80)}..."`,
                  )
                  if (hasDailyTopics && activeDailyTopics) {
                    logger.info(`   🎲 Daily Topics Active: [${activeDailyTopics.join(", ")}]`)
                  }
                  logger.info(`   💭 AI Reasoning: ${bestAction.reasoning}`)
                  let finalContent = bestAction.content
                  if (bestAction.type === "reply" && finalContent && tweetData.username) {
                    const mention = `@${tweetData.username} `
                    if (
                      !finalContent.startsWith(mention) &&
                      !finalContent.startsWith(`@${tweetData.username}`)
                    ) {
                      finalContent = mention + finalContent
                    } else {
                      logger.info(`✅ [BATCH] @mention already present in batch reply`)
                    }
                    if (finalContent.length > 280) {
                      const remainingSpace = 280 - mention.length - 3 // -3 for "..."
                      finalContent =
                        mention +
                        finalContent.substring(mention.length, mention.length + remainingSpace) +
                        "..."
                    }
                  }

                  await this.queueAction({
                    id: `${tweetData.id}_${bestAction.type}_${Date.now()}`,
                    type: bestAction.type as ActionType,
                    tweetId: tweetData.id,
                    content: finalContent,
                    score: bestAction.score,
                    reasoning: bestAction.reasoning,
                    priority: this.calculatePriority(bestAction.score, tweetData),
                    queuedAt: new Date(),
                    tweet: tweetData,
                  })
                }
              }
            }
          }

          logger.info(`✅ Completed batch ${batchIndex + 1}/${batches.length}`)

          // Add small delay between batches to avoid rate limiting
          if (batchIndex < batches.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 1000))
          }
        } catch (error) {
          logger.error(`Failed to process batch ${batchIndex + 1}:`, error)

          // Fallback: mark all tweets in this batch as failed
          for (const { memory } of batch) {
            await this.storeDecision(memory.platformId!, "none", 0, "Batch processing failed")
          }
        }
      }

      // Save updated queue
      await this.saveActionQueue()

      logger.info(
        `🎯 BATCH PROCESSING COMPLETE: Processed ${filteredTweets.length} tweets in ${batches.length} batches (saved ~${Math.round(filteredTweets.length * 300)} tokens)`,
      )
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
      /^@(\w+): ([\s\S]+?)\n\[(\d+) likes, (\d+) retweets, (\d+) replies\]$/,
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

    let tweetLanguage: string | undefined = undefined
    if (memory.tags && Array.isArray(memory.tags)) {
      const langTag = memory.tags.find((tag: string) => tag.startsWith("lang:"))
      if (langTag) {
        tweetLanguage = langTag.replace("lang:", "")
      }
    }
    if (!tweetLanguage && (memory as any).context?.language) {
      tweetLanguage = (memory as any).context.language
    }

    // Pre-filtering to reduce LLM calls
    // Skip low-quality tweets before expensive LLM processing
    if (!this.shouldProcessTweet(tweetText, likes, retweets, replies, username, tweetLanguage)) {
      await this.storeDecision(
        memory.platformId,
        "none",
        0,
        "Pre-filtered: low quality signal or language not allowed",
      )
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
        // Generate content and variations for quote/reply actions
        let content = action.content
        let variations: PostVariation[] = []
        let originalVersion: PostVariation | undefined = undefined
        let thought = ""

        if (action.type === "quote" || action.type === "reply") {
          logger.info(
            `🔄 Generating content and variations for ${action.type} action on tweet ${tweetData.id}`,
          )

          if (action.type === "quote") {
            const quoteResult = await this.generateQuote(
              tweetData,
              character,
              contextResult.memories,
            )
            content = quoteResult.quote
            variations = quoteResult.variations
            originalVersion = quoteResult.originalVersion
            thought = quoteResult.thought

            logger.info(
              `✅ Quote generation complete - Content: "${content}" | Variations: ${variations.length} | OriginalVersion: ${originalVersion ? "YES" : "NO"}`,
            )
            if (variations.length > 0) {
              logger.info(
                `📝 Quote variations: ${variations.map((v, i) => `[${i}] "${v.content}"`).join(" | ")}`,
              )
            }
          } else if (action.type === "reply") {
            const replyResult = await this.generateReply(
              tweetData,
              character,
              contextResult.memories,
            )
            content = replyResult.reply
            variations = replyResult.variations
            originalVersion = replyResult.originalVersion
            thought = replyResult.thought

            logger.info(
              `✅ Reply generation complete - Content: "${content}" | Variations: ${variations.length} | OriginalVersion: ${originalVersion ? "YES" : "NO"}`,
            )
            if (variations.length > 0) {
              logger.info(
                `📝 Reply variations: ${variations.map((v, i) => `[${i}] "${v.content}"`).join(" | ")}`,
              )
            }
          }
        }

        logger.info(
          `✅ Queuing ${action.type} action for tweet ${tweetData.id} - score ${action.score} vs threshold ${threshold}`,
        )
        logger.info(
          `📦 Queueing with variations data: variations=${variations.length}, originalVersion=${originalVersion ? "YES" : "NO"}, content="${content}"`,
        )

        await this.queueAction({
          id: `${tweetData.id}_${action.type}_${Date.now()}`,
          type: action.type,
          tweetId: tweetData.id!,
          score: action.score,
          reasoning: action.reasoning,
          content: content,
          variations: variations,
          originalVersion: originalVersion,
          thought: thought,
          priority: this.calculatePriority(action.score, tweetData, isExceptionalContent),
          queuedAt: new Date(),
          tweet: tweetData,
        })
      } else {
        const timePenalty = this.calculateTimePenalty(action.type)
        logger.info(
          `❌ Skipping ${action.type} action for tweet ${tweetData.id} - score ${action.score} vs threshold ${threshold} (time penalty: ${timePenalty})`,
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

      // Check for daily topics (these override normal topic selection)
      const dailyTopics = getActiveDailyTopics(character.dailyTopics as any)
      if (dailyTopics) {
        logger.info(
          `✅ Using ${dailyTopics.length} daily topics for interaction scoring: ${dailyTopics.join(", ")}`,
        )
      } else {
        logger.info("⚠️ No active daily topics found, using normal topic selection")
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

      // Build topics text based on daily topics or normal topics
      let topicsText: string
      if (dailyTopics && dailyTopics.length > 0) {
        topicsText = dailyTopics.join(", ")
      } else {
        topicsText = character.topics?.join(", ") || ""
      }

      const prompt = `You are ${character.name}, deciding how to engage with a Twitter post.

<character>
<bio>${bioText}</bio>
<style>${styleText}</style>
<topics>${topicsText}</topics>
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
${dailyTopics && dailyTopics.length > 0 ? `\n\nIMPORTANT: You have daily topics set: ${dailyTopics.join(", ")}. Prioritize engagement with tweets related to these topics.` : ""}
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
<topics>${topicsText}</topics>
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
${dailyTopics && dailyTopics.length > 0 ? `\n\nIMPORTANT: You have daily topics set: ${dailyTopics.join(", ")}. Prioritize engagement with tweets related to these topics.` : ""}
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
  ): Promise<{
    reply: string
    variations: PostVariation[]
    originalVersion: PostVariation
    thought: string
  }> {
    try {
      // Calculate @mention overhead: "@username " format
      const username = tweet.username || "user"
      const mentionLength = `@${username} `.length // e.g., "@elonmusk " = 10 chars

      // Use character's reply length constraints, capping only at Twitter's limit
      // Subtract mention length to ensure final reply (with @mention) fits in 280 chars
      const baseMaxLength = Math.min(character.replyLengthConstraints?.max || 280, 280) // Cap at Twitter's 280 char limit
      const maxLength = baseMaxLength - mentionLength // Reserve space for @mention
      const minLength = Math.max((character.replyLengthConstraints?.min || 10) - mentionLength, 10) // Adjust min length, but keep it reasonable

      // Check for daily topics (these override normal topic selection)
      let dailyTopics: string[] | null = null
      logger.info(
        `🔍 DEBUG: Checking character.dailyTopics for reply generation: ${JSON.stringify(character.dailyTopics)}`,
      )
      if (character.dailyTopics) {
        const dailyTopicsData = character.dailyTopics as {
          topics: string[]
          setAt: string
          expiresAt: string
        } | null
        logger.info(`🔍 DEBUG: dailyTopicsData for reply: ${JSON.stringify(dailyTopicsData)}`)
        if (dailyTopicsData && dailyTopicsData.topics && dailyTopicsData.topics.length > 0) {
          // Check if topics are still valid (not expired)
          const now = new Date()
          const expiryDate = new Date(dailyTopicsData.expiresAt)
          logger.info(
            `🔍 DEBUG: Reply generation - Current time: ${now.toISOString()}, Expiry time: ${expiryDate.toISOString()}, Is active: ${now <= expiryDate}`,
          )
          if (now <= expiryDate) {
            dailyTopics = dailyTopicsData.topics
            logger.info(
              `✅ Using ${dailyTopics.length} daily topics for reply generation: ${dailyTopics.join(", ")}`,
            )
          } else {
            logger.info(
              "⚠️ Daily topics have expired for reply generation, using normal topic selection",
            )
          }
        }
      } else {
        logger.info("❌ No daily topics found in character data for reply generation")
      }

      // Extract daily engagement rules from character
      let dailyEngagementRules: Array<{ topic: string; guideline: string }> | null = null
      if (character.dailyEngagementRules && Array.isArray(character.dailyEngagementRules)) {
        dailyEngagementRules = character.dailyEngagementRules as Array<{
          topic: string
          guideline: string
        }>
        logger.info(`✅ REPLY - Found ${dailyEngagementRules.length} engagement rules`)
        logger.info(
          `📋 REPLY - Engagement rules topics: ${dailyEngagementRules.map((r) => r.topic).join(", ")}`,
        )
      } else {
        logger.info(`❌ REPLY - No engagement rules found in character data`)
      }

      // Extract topic context from the tweet
      const tweetText = tweet.text || ""
      const topicContext = {
        topic: tweetText.substring(0, 100), // Use first 100 chars as topic
        reasoning: `Replying to @${tweet.username}'s tweet`,
        keywords: tweetText
          .split(" ")
          .filter((word) => word.length > 4)
          .slice(0, 5), // Extract 5 keywords
      }

      // Use V3 reply generation system
      const prompt = await buildEnhancedReplyGenerationPromptV3({
        character,
        agentData: this.agentData,
        originalTweet: {
          authorName: tweet.username || "Unknown",
          authorHandle: tweet.username || "unknown",
          content: tweetText,
          timestamp:
            typeof tweet.timestamp === "number"
              ? new Date(tweet.timestamp)
              : tweet.timestamp || new Date(),
        },
        topicContext,
        minLength,
        maxLength,
        dailyTopics,
        dailyEngagementRules,
      })

      const response = await callLLM<z.infer<typeof replyGenerationSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "large", // Use large model for content generation
        maxTokens: 600, // Reduced from 800 to encourage shorter responses
        temperature: 0.8,
        zodSchema: replyGenerationSchema,
        tracking: {
          agentId: this.agentData.id,
          userId: this.agentData.userId ?? undefined,
          flowType: "agent-workflow",
          tags: ["sigma-engine", "channel:twitter", "operation:reply"],
        },
      })

      const reply = response?.reply || "Thanks for sharing this!"
      const thought = response?.reasoning || "Engaging with this tweet"

      // Validate length and warn if too long
      let finalReply = reply
      if (reply.length > maxLength) {
        logger.warn(`Generated reply too long (${reply.length} chars), truncating to ${maxLength}`)
        finalReply = reply.substring(0, maxLength - 3) + "..."
      }

      if (reply.length < minLength) {
        logger.warn(`Generated reply too short (${reply.length} chars), using fallback`)
        finalReply = "Interesting perspective!"
      }

      // Ensure @mention is present (safety net in case LLM didn't include it)
      const mention = `@${username} `
      if (!finalReply.startsWith(mention) && !finalReply.startsWith(`@${username}`)) {
        logger.info(`Adding missing @mention to reply for user @${username}`)
        finalReply = mention + finalReply
      }

      // Final length validation with @mention included
      // Twitter's hard limit is 280 characters, so we must enforce this
      if (finalReply.length > 280) {
        logger.warn(`Reply with @mention too long (${finalReply.length} chars), truncating to 280`)
        // Truncate but keep the @mention intact
        const remainingSpace = 280 - mention.length - 3 // -3 for "..."
        finalReply =
          mention + finalReply.substring(mention.length, mention.length + remainingSpace) + "..."
      }

      // Generate variations
      let variations: PostVariation[] = []
      try {
        logger.info(`🔄 Attempting to generate reply variations...`)
        const variationsPrompt = this.buildReplyVariationsPrompt(
          character,
          finalReply,
          thought,
          tweet,
          minLength,
          maxLength,
        )

        logger.debug(`Variations prompt length: ${variationsPrompt.length} chars`)
        const variationsResponse = await callLLM<z.infer<typeof replyVariationsSchema>>(
          variationsPrompt,
          {
            apiKey: ANTHROPIC_KEY,
            provider: "anthropic",
            modelSize: "large",
            maxTokens: 4000,
            maxTimeout: 30000,
            temperature: 0.9,
            zodSchema: replyVariationsSchema,
          },
        )

        logger.info(`🔄 LLM response received for reply variations: ${!!variationsResponse}`)
        if (variationsResponse) {
          logger.info(
            `🔄 Variations response has variations: ${!!variationsResponse.variations}, count: ${variationsResponse.variations?.length || 0}`,
          )
        }

        if (variationsResponse && variationsResponse.variations) {
          variations = variationsResponse.variations.map((v) => {
            let variationContent = v.reply

            // Ensure each variation also has @mention (safety check)
            if (
              !variationContent.startsWith(mention) &&
              !variationContent.startsWith(`@${username}`)
            ) {
              variationContent = mention + variationContent
            }

            // Validate variation length with @mention
            if (variationContent.length > 280) {
              const remainingSpace = 280 - mention.length - 3
              variationContent =
                mention +
                variationContent.substring(mention.length, mention.length + remainingSpace) +
                "..."
            }

            return {
              content: variationContent,
              thought: v.reasoning,
              style: v.style || "standard",
              objectives: v.objectives || ["Engaging reply variation"],
              lengthType: v.lengthType || "standard",
            }
          })
          logger.info(`✅ Generated ${variations.length} variations for reply`)
        } else {
          logger.warn(`❌ No variations in LLM response for reply`)
        }
      } catch (error) {
        logger.error("Failed to generate reply variations, continuing with original only:", error)
      }

      logger.debug(`Generated reply: ${finalReply.length} chars - "${finalReply}"`)
      logger.info(
        `🔧 Reply generation returning: reply="${finalReply}", variations=${variations.length}, originalVersion=YES`,
      )

      // Create the combined variations array with original as first element
      const allVariations: PostVariation[] = [
        {
          content: finalReply,
          thought: thought,
          style: "original",
          objectives: ["Primary reply following character voice and guidelines"],
          isOriginal: true,
        },
        ...variations,
      ]

      return {
        reply: finalReply,
        variations: allVariations,
        originalVersion: {
          content: finalReply,
          thought: thought,
          style: "original",
          objectives: ["Primary reply following character voice and guidelines"],
        },
        thought,
      }
    } catch (error) {
      logger.error("Failed to generate reply:", error)
      return {
        reply: "Thanks for sharing this!",
        variations: [
          {
            content: "Thanks for sharing this!",
            thought: "Error fallback reply",
            style: "original",
            isOriginal: true,
          },
        ],
        originalVersion: {
          content: "Thanks for sharing this!",
          thought: "Error fallback reply",
          style: "original",
          objectives: ["Fallback reply due to generation error"],
        },
        thought: "Error fallback reply",
      }
    }
  }

  private buildReplyVariationsPrompt(
    character: any,
    originalReply: string,
    originalThought: string,
    tweet: Tweet,
    minLength: number,
    maxLength: number,
  ): string {
    const characterName = character.name
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio

    return `You are ${characterName}. You've just created this reply to a tweet:

<original_tweet>
@${tweet.username}: "${tweet.text}"
</original_tweet>

<original_reply>
${originalReply}
</original_reply>

<original_thought>
${originalThought}
</original_thought>

Now create 4 different variations of this reply that maintain the same core message but offer different approaches.

Return your response in this exact JSON format:

{
  "variations": [
    {
      "reply": "shorter version (${Math.floor(minLength * 0.8)}-${Math.floor(maxLength * 0.6)} chars)",
      "reasoning": "explain why this variation works",
      "tone": "describe the tone",
      "style": "concise",
      "objectives": ["be brief", "maintain impact"],
      "lengthType": "shorter"
    },
    {
      "reply": "standard variation with different wording",
      "reasoning": "explain the approach",
      "tone": "describe the tone",
      "style": "standard",
      "objectives": ["maintain core message", "different phrasing"],
      "lengthType": "standard"
    },
    {
      "reply": "longer detailed version (up to 25% below the max ${maxLength} chars)",
      "reasoning": "explain the elaboration",
      "tone": "describe the tone",
      "style": "detailed",
      "objectives": ["provide more depth", "expand on ideas"],
      "lengthType": "longer"
    },
    {
      "reply": "alternative angle or framing",
      "reasoning": "explain the different perspective",
      "tone": "describe the tone",
      "style": "alternative",
      "objectives": ["different angle", "fresh perspective"],
      "lengthType": "standard"
    }
  ]
}

<requirements>
- Each variation must stay true to ${characterName}'s voice and character
- Maintain the core message and intent of the original reply
- Keep replies concise and Twitter-appropriate
- Ensure each variation feels natural and not forced
- Each must be within Twitter's character limits
- Provide distinct value - not just minor word changes
- CRITICAL: Include all required fields: reply, reasoning, tone, style, objectives, lengthType
</requirements>`
  }

  private async generateQuote(
    tweet: Tweet,
    character: any,
    contextMemories: Memory[],
  ): Promise<{
    quote: string
    variations: PostVariation[]
    originalVersion: PostVariation
    thought: string
  }> {
    try {
      // Enhanced memory integration like post system
      let memorySections: string[] = []
      if (this.memoryAdapter) {
        // Get recent quotes to avoid repetition
        const recentQuotes = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          action: "quote",
          limit: 5,
          orderBy: "recency",
        })

        // Get rejected quotes to learn from feedback
        const rejectedQuotes = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          action: "quote",
          limit: 10,
          orderBy: "recency",
          status: "rejected",
        })

        // Get relevant quotes for this type of content
        const relevantQuotes = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          action: "quote",
          limit: 5,
          orderBy: "relevance",
          query: `Quote tweet about: ${tweet.text?.substring(0, 100)}`,
        })

        if (recentQuotes.memories.length > 0) {
          memorySections.push(`Do not repeat content from recent quotes:
          <recent_quotes>
          ${recentQuotes.memories.map((memory) => `<quote>${memory.content}</quote>`).join("\n")}
          </recent_quotes>`)
        }

        if (rejectedQuotes.memories.length > 0) {
          memorySections.push(`These quotes were rejected by the user. Learn from the feedback to avoid more rejections:
          <rejected_quotes>
          ${rejectedQuotes.memories.map((memory) => `<quote>${memory.content}${memory.feedback?.reason ? ` Feedback: "${memory.feedback.reason}"` : ""}</quote>`).join("\n")}
          </rejected_quotes>`)
        }

        if (relevantQuotes.memories.length > 0) {
          memorySections.push(`These quotes are relevant to similar content. Use them to understand preferred quote style, but make your response unique:
          <relevant_quotes>
          ${relevantQuotes.memories.map((memory) => `<quote>${memory.content}</quote>`).join("\n")}
          </relevant_quotes>`)
        }

        // Get relevant document knowledge for quote context
        const relevantDocumentKnowledge = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          action: "knowledge",
          platform: "document",
          limit: 3, // Slightly more for quotes - 3 most relevant chunks
          orderBy: "relevance",
          query: `Quote perspective on: ${tweet.text?.substring(0, 150)}`,
        })

        if (relevantDocumentKnowledge.memories.length > 0) {
          const docKnowledge = relevantDocumentKnowledge.memories
            .map((memory) => {
              const importanceTag =
                memory.tags?.find((tag) => tag.startsWith("importance:"))?.split(":")[1] || "medium"
              const sourceTag =
                memory.tags?.find((tag) => tag.startsWith("source:"))?.split(":")[1] || "document"
              return `[${importanceTag.toUpperCase()}] ${memory.content} (Source: ${sourceTag})`
            })
            .join("\n")

          memorySections.push(`You may reference relevant knowledge from your uploaded documents if it adds valuable perspective to your quote. Keep it insightful but concise:
          <document_knowledge>
          ${docKnowledge}
          </document_knowledge>`)
        }
      }

      const contextText =
        contextMemories.length > 0
          ? contextMemories.map((m) => `- ${m.content}`).join("\n")
          : "No relevant previous context"

      const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
      const loreText = character.lore?.join(" ") || ""

      // Use post style for quotes (more like original posts)
      const styleAll = character.style?.all?.join(", ") || ""
      const stylePost = character.style?.post?.join(", ") || ""
      const styleText = `${styleAll} ${stylePost}`.trim()

      const maxLength = Math.min(character.postLengthConstraints?.max || 280, 280)
      const minLength = character.postLengthConstraints?.min || 30

      const prompt = `You are ${character.name}, adding your perspective to this tweet via quote tweet. Be insightful but concise.

<character>
<name>${character.name}</name>
<bio>${bioText}</bio>
<lore>${loreText}</lore>
<topics>${character.topics?.join(", ") || ""}</topics>
<style>${styleText}</style>
<adjectives>${character.adjectives?.join(", ") || ""}</adjectives>
<style_guidelines>${styleText}</style_guidelines>
<post_examples>${character.postExamples?.slice(0, 3).join("\n") || ""}</post_examples>
</character>

<original_tweet>
@${tweet.username}: "${tweet.text}"
</original_tweet>

<context>
${contextText}
</context>

${memorySections.length > 0 ? `<memories>\n${memorySections.join("\n")}\n</memories>` : ""}

<task>
Write a quote tweet that:
- Adds your unique perspective or insight
- Complements the original tweet with valuable commentary
- Reflects your expertise and viewpoint
- Matches your posting style from the guidelines above
- Is concise and impactful (${minLength}-${maxLength} characters - quote tweets need room for the original!)
- Feels natural and authentic to your character
- CRITICAL: Follow style guidelines and avoid patterns from rejected quotes
- CRITICAL: Do not repeat or closely paraphrase recent quotes listed above
- Provides additional value through analysis, context, or a different angle
- Be human - talk however you want - be short tho
IMPORTANT: Quote tweets compete for attention - make your addition meaningful and brief.

STYLE REQUIREMENTS:
• SHOULD use clear, simple language.
• SHOULD be spartan and informative.
• SHOULD use short, impactful sentences.
• SHOULD use active voice; avoid passive voice.
• SHOULD use bullet point lists in social media posts.
• SHOULD use data and examples to support claims when possible.
• SHOULD use "you" and "your" to directly address the reader.
• AVOID using em dashes (—) anywhere in your response. Use only commas, periods, or other standard punctuation. If you need to connect ideas, use a period or a semicolon, but never an em dash.
• AVOID constructions like "...not just this, but also this".
• AVOID metaphors and clichés.
• AVOID generalizations.
• AVOID common setup language in any sentence, including: in conclusion, in closing, etc.
• AVOID output warnings or notes, just the output requested.
• AVOID unnecessary adjectives and adverbs.
• AVOID hashtags.
• AVOID semicolons.
• AVOID markdown.
• AVOID asterisks.
• AVOID these words: "can, may, just, that, very, really, literally, actually, certainly, probably, basically, could, maybe, delve, embark, enlightening, esteemed, shed light, craft, crafting, imagine, realm, game-changer, unlock, discover, skyrocket, abyss, not alone, in a world where, revolutionize, disruptive, utilize, utilizing, dive deep, tapestry, illuminate, unveil, pivotal, intricate, elucidate, hence, furthermore, realm, however, harness, exciting, groundbreaking, cutting-edge, remarkable, it, remains to be seen, glimpse into, navigating, landscape, stark, testament, in summary, in conclusion, moreover, boost, skyrocketing, opened up, powerful, inquiries, ever-evolving
</task>`

      const response = await callLLM<z.infer<typeof quoteGenerationSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "large", // Use large model for content generation
        maxTokens: 600, // Reduced from 800 to encourage shorter responses
        temperature: 0.8,
        zodSchema: quoteGenerationSchema,
      })

      const quote = response?.quote || "Great point!"
      const thought = response?.reasoning || "Quoting this tweet with commentary"

      // Validate length and warn if too long
      let finalQuote = quote
      if (quote.length > maxLength) {
        logger.warn(`Generated quote too long (${quote.length} chars), truncating to ${maxLength}`)
        finalQuote = quote.substring(0, maxLength - 3) + "..."
      }

      if (quote.length < minLength) {
        logger.warn(`Generated quote too short (${quote.length} chars), using fallback`)
        finalQuote = "Insightful perspective!"
      }

      // Generate variations
      let variations: PostVariation[] = []
      try {
        const variationsPrompt = this.buildQuoteVariationsPrompt(
          character,
          finalQuote,
          thought,
          tweet,
          minLength,
          maxLength,
        )

        logger.debug(`Quote variations prompt length: ${variationsPrompt.length} chars`)
        const variationsResponse = await callLLM<z.infer<typeof quoteVariationsSchema>>(
          variationsPrompt,
          {
            apiKey: ANTHROPIC_KEY,
            provider: "anthropic",
            modelSize: "large",
            maxTokens: 4000,
            maxTimeout: 30000,
            temperature: 0.9,
            zodSchema: quoteVariationsSchema,
          },
        )

        if (variationsResponse && variationsResponse.variations) {
          variations = variationsResponse.variations.map((v) => ({
            content: v.quote,
            thought: v.reasoning,
            style: v.style || "standard",
            objectives: v.objectives || ["Insightful quote variation"],
            lengthType: v.lengthType || "standard",
          }))
        } else {
          logger.warn(`No variations in LLM response for quote`)
        }
      } catch (error) {
        logger.error("Failed to generate quote variations, continuing with original only:", error)
      }

      logger.debug(`Generated quote: ${finalQuote.length} chars - "${finalQuote}"`)

      // Create the combined variations array with original as first element
      const allVariations: PostVariation[] = [
        {
          content: finalQuote,
          thought: thought,
          style: "original",
          objectives: ["Primary quote following character voice and guidelines"],
          isOriginal: true,
        },
        ...variations,
      ]

      return {
        quote: finalQuote,
        variations: allVariations,
        originalVersion: {
          content: finalQuote,
          thought: thought,
          style: "original",
          objectives: ["Primary quote following character voice and guidelines"],
        },
        thought,
      }
    } catch (error) {
      logger.error("Failed to generate quote:", error)
      return {
        quote: "Great point!",
        variations: [
          {
            content: "Great point!",
            thought: "Error fallback quote",
            style: "original",
            isOriginal: true,
          },
        ],
        originalVersion: {
          content: "Great point!",
          thought: "Error fallback quote",
          style: "original",
          objectives: ["Fallback quote due to generation error"],
        },
        thought: "Error fallback quote",
      }
    }
  }

  private buildQuoteVariationsPrompt(
    character: any,
    originalQuote: string,
    originalThought: string,
    tweet: Tweet,
    minLength: number,
    maxLength: number,
  ): string {
    const characterName = character.name
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio

    return `You are ${characterName}. You've just created this quote tweet commentary:

<original_tweet>
@${tweet.username}: "${tweet.text}"
</original_tweet>

<original_quote>
${originalQuote}
</original_quote>

<original_thought>
${originalThought}
</original_thought>

Now create 4 different variations of this quote tweet that maintain the same core message but offer different approaches.

Return your response in this exact JSON format:

{
  "variations": [
    {
      "quote": "shorter version (${Math.floor(minLength * 0.8)}-${Math.floor(maxLength * 0.6)} chars)",
      "reasoning": "explain why this variation works",
      "perspective": "describe the perspective",
      "style": "concise",
      "objectives": ["be brief", "maintain impact"],
      "lengthType": "shorter"
    },
    {
      "quote": "standard variation with different wording",
      "reasoning": "explain the approach",
      "perspective": "describe the perspective",
      "style": "standard",
      "objectives": ["maintain core message", "different phrasing"],
      "lengthType": "standard"
    },
    {
      "quote": "longer detailed version (up to 25% of the max length - which is:${maxLength} chars)",
      "reasoning": "explain the elaboration",
      "perspective": "describe the perspective",
      "style": "detailed",
      "objectives": ["provide more depth", "expand on ideas"],
      "lengthType": "longer"
    },
    {
      "quote": "alternative angle or framing",
      "reasoning": "explain the different perspective",
      "perspective": "describe the alternative perspective",
      "style": "alternative",
      "objectives": ["different angle", "fresh perspective"],
      "lengthType": "standard"
    }
  ]
}

<requirements>
- Each variation must stay true to ${characterName}'s voice and character
- Maintain the core message and intent of the original quote
- Keep quote tweets concise and Twitter-appropriate
- Ensure each variation feels natural and not forced
- Each must be within Twitter's character limits
- Provide distinct value - not just minor word changes
- CRITICAL: Include all required fields: quote, reasoning, perspective, style, objectives, lengthType
</requirements>`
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
          // Username is stored in content, not needed in context
        },
        platformId: action.tweetId,
        targetUserId: action.tweet.userId || undefined, // CRITICAL FIX: Don't fall back to username!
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
    // TESTING: Disable time penalties for more frequent interactions
    if (process.env.NODE_ENV === "development") return 0

    const lastAction = this.lastActionTimestamps[actionType]

    // No penalty if this action type has never been taken
    if (!lastAction) return 0

    const timeSinceAction = Date.now() - lastAction.getTime()
    const weeklyLimit = this.rateLimits[actionType].limit

    if (weeklyLimit === 0) return 10 // Disabled

    // Calculate ideal interval between actions (in milliseconds)
    const weekInMs = 7 * 24 * 60 * 60 * 1000
    const idealInterval = weekInMs / weeklyLimit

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

    const allowedLanguages = this.settings.allowedLanguages || ["en"]
    const tweetLanguage = action.tweet.language?.toLowerCase()

    if (tweetLanguage && !allowedLanguages.includes(tweetLanguage)) {
      logger.debug(`Skipping ${action.type} for tweet ${action.tweetId} - language not allowed`)
      return
    }

    if (
      !tweetLanguage &&
      !this.isTextInAllowedLanguage(action.tweet.text || "", allowedLanguages)
    ) {
      logger.debug(
        `Skipping ${action.type} for tweet ${action.tweetId} - text doesn't match allowed languages`,
      )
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
                const twitterActionData = this.scoredActionToTwitterAction(action)
                const result = await this.sendAction(twitterActionData)
                const finalActionData = this.scoredActionToTwitterAction(action, result)

                const autoActionResult = await db
                  .insert(actionsTable)
                  .values({
                    agentId: this.agentData.id,
                    client: "twitter",
                    type: action.type,
                    status: "approved",
                    data: finalActionData,
                  })
                  .returning()

                await actionClassificationService.classifyAndStore({
                  actionId: autoActionResult[0].id,
                  agentId: autoActionResult[0].agentId,
                  client: autoActionResult[0].client,
                  type: autoActionResult[0].type,
                  data: autoActionResult[0].data,
                })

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
                const pendingActionData = this.scoredActionToTwitterAction(action)

                const pendingActionResult = await db
                  .insert(actionsTable)
                  .values({
                    agentId: this.agentData.id,
                    client: "twitter",
                    type: action.type,
                    status: "pending",
                    data: pendingActionData,
                  })
                  .returning()

                await actionClassificationService.classifyAndStore({
                  actionId: pendingActionResult[0].id,
                  agentId: pendingActionResult[0].agentId,
                  client: pendingActionResult[0].client,
                  type: pendingActionResult[0].type,
                  data: pendingActionResult[0].data,
                })

                // Store memory ID mapping for later use in approval/rejection
                if (action.memoryId) {
                  await this.runtime.setCache(
                    `action_memory_${pendingActionResult[0].id}`,
                    action.memoryId,
                    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
                  )
                }

                // Send SMS notification if enabled
                if (this.notificationService.isEnabled()) {
                  await this.notificationService.notifyActionCreated(
                    pendingActionResult[0],
                    this.agentData.id,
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
              const bestTwitterActionData = this.scoredActionToTwitterAction(bestAction)
              const result = await this.sendAction(bestTwitterActionData)
              const bestFinalActionData = this.scoredActionToTwitterAction(bestAction, result)

              const autoActionResult = await db
                .insert(actionsTable)
                .values({
                  agentId: this.agentData.id,
                  client: "twitter",
                  type: bestAction.type,
                  status: "approved",
                  data: bestFinalActionData,
                })
                .returning()

              await actionClassificationService.classifyAndStore({
                actionId: autoActionResult[0].id,
                agentId: autoActionResult[0].agentId,
                client: autoActionResult[0].client,
                type: autoActionResult[0].type,
                data: autoActionResult[0].data,
              })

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
              const bestPendingActionData = this.scoredActionToTwitterAction(bestAction)

              const pendingActionResult = await db
                .insert(actionsTable)
                .values({
                  agentId: this.agentData.id,
                  client: "twitter",
                  type: bestAction.type,
                  status: "pending",
                  data: bestPendingActionData,
                })
                .returning()

              await actionClassificationService.classifyAndStore({
                actionId: pendingActionResult[0].id,
                agentId: pendingActionResult[0].agentId,
                client: pendingActionResult[0].client,
                type: pendingActionResult[0].type,
                data: pendingActionResult[0].data,
              })

              if (bestAction.memoryId) {
                await this.runtime.setCache(
                  `action_memory_${pendingActionResult[0].id}`,
                  bestAction.memoryId,
                  new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                )
              }

              // Send SMS notification if enabled
              if (this.notificationService.isEnabled()) {
                await this.notificationService.notifyActionCreated(
                  pendingActionResult[0],
                  this.agentData.id,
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
        // logger.warn("No executable actions available to force")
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
    logger.info(
      `💾 Converting ${action.type} ScoredAction to TwitterAction - variations=${action.variations?.length || 0}, originalVersion=${action.originalVersion ? "YES" : "NO"}`,
    )

    // For replies and quotes, ensure we have a proper variations array
    let variations: PostVariation[] = []
    if (action.type === "reply" || action.type === "quote") {
      // Always include the original as the first variation
      if (action.originalVersion) {
        variations.push({
          ...action.originalVersion,
          isOriginal: true,
        })
      } else if (action.content) {
        // Fallback if no originalVersion provided
        variations.push({
          content: action.content,
          thought: action.thought || "Original version",
          isOriginal: true,
        })
      }

      // Add the other variations
      if (action.variations && action.variations.length > 0) {
        variations.push(...action.variations)
      }
    }

    const twitterAction = {
      client: "twitter",
      type: action.type,

      ...(action.type === "quote" && {
        content: action.content,
        quotedTweet: action.tweet as Tweet,
        selectedIndex: 0,
        variations: variations,
      }),

      ...(action.type === "reply" && {
        content: action.content,
        replyingTo: action.tweet as Tweet,
        selectedIndex: 0,
        variations: variations,
      }),

      ...(action.type === "repost" && { repostedTweet: action.tweet as Tweet }),
      ...(action.type === "like" && { likedTweet: action.tweet as Tweet }),

      ...(result && { posted: result }),
    } as TwitterAction

    if (action.type === "quote" || action.type === "reply") {
      // Type assertion for reply/quote actions which have variations
      const actionWithVariations = twitterAction as TwitterReplyData | TwitterQuoteData
      logger.info(
        `💾 Final TwitterAction for storage: hasVariations=${!!actionWithVariations.variations}, variationsCount=${actionWithVariations.variations?.length || 0}, hasOriginalVersion=${!!(actionWithVariations as any).originalVersion}`,
      )
    }

    return twitterAction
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

        // Check if a variation is selected and use that content instead
        let replyContent = action.content
        const selectedIndex = (action as any).selectedIndex ?? 0

        if (action.variations && action.variations[selectedIndex]) {
          const variation = action.variations[selectedIndex]
          if (variation && variation.content) {
            replyContent = variation.content
          }
        }

        // Check for duplicate content within the same conversation/thread
        // Get the conversation ID from the tweet we're replying to
        const conversationId = action.replyingTo.conversationId || action.replyingTo.id

        // Query only replies in this conversation using PostgreSQL JSON operators
        const existingRepliesInConversation = await db
          .select()
          .from(actionsTable)
          .where(
            and(
              eq(actionsTable.agentId, this.agentData.id),
              eq(actionsTable.client, "twitter"),
              eq(actionsTable.type, "reply"),
              eq(actionsTable.status, "approved"),
              sql`(
                ${actionsTable.data}->'replyingTo'->>'conversationId' = ${conversationId}
                OR ${actionsTable.data}->'replyingTo'->>'id' = ${conversationId}
              )`,
            ),
          )

        const normalizedNewContent = replyContent.trim().toLowerCase()
        for (const existingReply of existingRepliesInConversation) {
          const existingData = existingReply.data as TwitterActionData | null
          if (!existingData || existingData.type !== "reply") continue

          const existingContent = existingData.content
          if (!existingContent) continue

          const normalizedExisting = existingContent.trim().toLowerCase()
          if (normalizedExisting === normalizedNewContent) {
            logger.warn(
              `[AutoReply] Duplicate reply content in conversation ${conversationId}. Content "${replyContent.substring(0, 50)}..." was already posted. Skipping.`,
            )
            throw new Error(
              `Duplicate reply content in conversation: "${replyContent.substring(0, 50)}..." was already posted`,
            )
          }
        }

        // Handle media uploads for replies
        let replyMediaIds: string[] = []
        if (action.imageData && action.imageData.length > 0) {
          logger.info(
            `📸 Uploading ${action.imageData.length} images for reply to ${action.replyingTo.id}`,
          )
          replyMediaIds = await this.uploadMediaForAction(action.imageData, client)
        }

        const replyResponse = await this.executeReply(
          action.replyingTo.id,
          replyContent,
          client,
          replyMediaIds,
        )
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

        // Check if a variation is selected and use that content instead
        let quoteContent = action.content
        const quoteSelectedIndex = (action as any).selectedIndex ?? 0

        if (action.variations && action.variations[quoteSelectedIndex]) {
          const variation = action.variations[quoteSelectedIndex]
          if (variation && variation.content) {
            quoteContent = variation.content
          }
        }

        // Handle media uploads for quotes
        let quoteMediaIds: string[] = []
        if (action.imageData && action.imageData.length > 0) {
          logger.info(
            `📸 Uploading ${action.imageData.length} images for quote of ${action.quotedTweet.id}`,
          )
          quoteMediaIds = await this.uploadMediaForAction(action.imageData, client)
        }

        const quoteResponse = await this.executeQuote(
          action.quotedTweet.id,
          quoteContent,
          client,
          quoteMediaIds,
        )
        await this.updateMetrics("quote")
        return {
          tweetId:
            quoteResponse.data?.create_tweet?.tweet_results?.result?.rest_id ||
            action.quotedTweet.id,
          postedAt: new Date(),
        }
      case "dm":
        throw new Error("DM action should be handled by DM client, not interaction client")
      default:
        throw new Error(`Unsupported action type: ${(action as any).type}`)
    }
  }

  private async executeReply(
    tweetId: string,
    content: string,
    client: TwitterClient,
    mediaIds?: string[],
  ) {
    const response = await sendReplyToTwitter(tweetId, content, client, mediaIds)
    if (response.errors && response.errors.length > 0) {
      for (const error of response.errors) {
        logger.error(`Reply action ${tweetId} failed with error (${error.code}) - ${error.message}`)
        if (error.code === 344) {
          logger.error(`We hit the rate limit, lets make sure we handle this`)
          // Log rate limit error to user
          try {
            await db.insert(agentUserLogsTable).values({
              agentId: this.agentData.id,
              level: "warn",
              data: {
                message:
                  "Your agent has been taking too many actions and will chill out for a bit. Reply actions are temporarily paused to avoid rate limits.",
                code: 429,
                hasAction: false,
                data: {
                  type: "rate_limit",
                  platform: "twitter",
                  operation: "reply",
                  errorCode: error.code,
                  timestamp: new Date().toISOString(),
                },
              },
            })
          } catch (logError) {
            logger.error("Failed to log rate limit error to agentUserLogsTable:", logError)
          }
        }
        // TODO: handle other errors with a generic message and a retry option
      }
    } else {
      logger.info(`Replied to tweet ${tweetId}`)
    }

    return response
  }

  private async executeQuote(
    tweetId: string,
    content: string,
    client: TwitterClient,
    mediaIds?: string[],
  ) {
    const response = await sendQuoteToTwitter(tweetId, content, client, mediaIds)
    if (response.errors && response.errors.length > 0) {
      for (const error of response.errors) {
        logger.error(`Quote action ${tweetId} failed with error (${error.code}) - ${error.message}`)
        if (error.code === 344) {
          logger.error(`We hit the rate limit, lets make sure we handle this`)
          // Log rate limit error to user
          try {
            await db.insert(agentUserLogsTable).values({
              agentId: this.agentData.id,
              level: "warn",
              data: {
                message:
                  "Your agent has been taking too many actions and will chill out for a bit. Quote tweet actions are temporarily paused to avoid rate limits.",
                code: 429,
                hasAction: false,
                data: {
                  type: "rate_limit",
                  platform: "twitter",
                  operation: "quote",
                  errorCode: error.code,
                  timestamp: new Date().toISOString(),
                },
              },
            })
          } catch (logError) {
            logger.error("Failed to log rate limit error to agentUserLogsTable:", logError)
          }
        }
        if (error.code === 226) {
          logger.error(`We hit bot protection, lets make sure we handle`)
        }
        // TODO: handle other errors with a generic message and a retry option
      }
    }
    return response
  }

  /**
   * Upload media for replies and quotes
   */
  private async uploadMediaForAction(
    imageData: Array<{ url: string; imageId?: string; id?: string }>,
    client: TwitterClient,
  ): Promise<string[]> {
    const mediaIds: string[] = []

    // Validate image count (max 2 images per post)
    const imagesToUpload = imageData.slice(0, 2)
    if (imageData.length > 2) {
      logger.warn(`Too many images (${imageData.length}), using first 2 only`)
    }

    // Upload each image
    for (const image of imagesToUpload) {
      try {
        logger.debug(`Uploading image ${image.imageId || image.id || "unknown"} for action`)

        // Determine media category
        let mediaCategory: "tweet_image" | "tweet_video" = "tweet_image"
        const urlLower = image.url.toLowerCase()
        if (urlLower.includes(".gif")) {
          // GIFs are handled as videos in Twitter's API
          mediaCategory = "tweet_video"
        } else if (
          urlLower.includes(".mp4") ||
          urlLower.includes(".mov") ||
          urlLower.includes(".mpeg")
        ) {
          mediaCategory = "tweet_video"
        }

        // Upload using TwitterClient's public method
        const mediaId = await client.uploadMediaFromUrl(image.url, mediaCategory)
        mediaIds.push(mediaId)
        logger.info(`Successfully uploaded media ${mediaId} for action`)
      } catch (error) {
        logger.error(`Failed to upload image for action:`, {
          error: error instanceof Error ? error.message : error,
          imageId: image.imageId || image.id || "unknown",
        })
        // Continue with other images even if one fails
      }
    }

    if (mediaIds.length === 0 && imageData.length > 0) {
      logger.error("All media uploads failed for action")
    }

    return mediaIds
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
    language?: string,
  ): boolean {
    // Skip very short tweets (likely spam or low-effort)
    if (text.length < 20) return false

    // Skip tweets with only links or mentions
    const textWithoutMentions = text.replace(/@\w+/g, "").trim()
    const textWithoutLinks = textWithoutMentions.replace(/https?:\/\/[^\s]+/g, "").trim()
    if (textWithoutLinks.length < 15) return false

    // Calculate engagement ratio
    const totalEngagement = likes + retweets + replies
    if (text.includes(`@${this.credentials.username}`)) return true

    const allowedLanguages = this.settings.allowedLanguages || ["en"]

    if (language) {
      const tweetLang = language.toLowerCase()
      if (!allowedLanguages.includes(tweetLang)) {
        return false
      }
    } else {
      if (!this.isTextInAllowedLanguage(text, allowedLanguages)) {
        return false
      }
    }

    const relevanceProfile = this.ensureRelevanceProfile()
    const relevanceDecision = evaluateCandidateRelevance({
      text,
      profile: relevanceProfile,
      metadata: {
        platform: "twitter",
        authorHandle: username,
      },
    })

    if (!relevanceDecision.allowed) {
      logger.debug("[RelevanceGate][Twitter] Skipping tweet due to relevance gate", {
        username,
        reason: relevanceDecision.reason,
        matchedThemes: relevanceDecision.matchedThemes,
        matchedKeywords: relevanceDecision.matchedKeywords,
        snippet: text.slice(0, 160).replace(/\s+/g, " "),
      })
      return false
    }

    // Always process tweets that mention us (override all other filters)
    if (
      this.BRAND_FILTER_CONFIG.ALLOW_MENTIONS_OVERRIDE &&
      text.includes(`@${this.credentials.username}`)
    ) {
      return true
    }

    // Filter out companies and brands - we only want to interact with individuals
    if (
      this.BRAND_FILTER_CONFIG.ENABLED &&
      this.isCompanyOrBrandAccount(username, text, likes, retweets, replies)
    ) {
      logger.debug(`Skipping tweet - company/brand account: @${username}`)
      return false
    }

    // Filter out obvious spam patterns only
    const spamPatterns = [
      /follow\s+for\s+follow/i,
      /check\s+out\s+my/i,
      /link\s+in\s+bio/i,
      /dm\s+for/i,
      /giveaway/i,
      /free\s+money/i,
      /click\s+here/i,
      /subscribe\s+to\s+my/i,
      /buy\s+now/i,
      /limited\s+time\s+offer/i,
      /act\s+now/i,
      /urgent/i,
      /don't\s+miss\s+out/i,
      /get\s+rich\s+quick/i,
    ]

    if (totalEngagement > 10 || text.length > 100) return true

    if (spamPatterns.some((pattern) => pattern.test(text))) {
      return false
    }

    // Process individual accounts for interactions
    return true
  }

  /**
   * Simple text-based language detection fallback
   * Returns true if text is likely in one of the allowed languages
   */
  private isTextInAllowedLanguage(text: string, allowedLanguages: string[]): boolean {
    // Remove mentions, URLs, hashtags for cleaner detection
    const cleanText = text
      .replace(/@\w+/g, "")
      .replace(/https?:\/\/[^\s]+/g, "")
      .replace(/#\w+/g, "")
      .trim()

    if (cleanText.length < 10) {
      // Too short to detect reliably - be conservative and reject if only specific languages are allowed
      // If English is allowed, allow short text (common for English)
      // If only non-English is allowed, reject (to avoid false positives)
      return allowedLanguages.includes("en")
    }

    // Check for non-Latin scripts (common indicators of non-English languages)
    const nonLatinScripts =
      /[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff\u0400-\u04ff\u0590-\u05ff\u0600-\u06ff\u0e00-\u0e7f\u1100-\u11ff\uac00-\ud7af]/
    if (nonLatinScripts.test(cleanText)) {
      // Check if any allowed language uses non-Latin scripts
      const nonLatinLanguages = ["ja", "zh", "ko", "th", "ar", "he", "ru", "uk", "bg", "sr", "el"]
      return allowedLanguages.some((lang) => nonLatinLanguages.includes(lang))
    }

    // Check for English if it's in allowed languages
    if (allowedLanguages.includes("en")) {
      const commonEnglishWords =
        /\b(the|and|is|are|was|were|this|that|with|from|have|has|had|you|your|they|them|their|what|when|where|why|how|can|could|should|would|will|been|being|been)\b/i
      if (commonEnglishWords.test(cleanText)) {
        return true
      }
    }

    // Check for Spanish if it's in allowed languages
    if (allowedLanguages.includes("es")) {
      const commonSpanishWords =
        /\b(el|la|los|las|de|que|y|a|en|un|una|con|por|para|es|son|está|están|tiene|tienen|fue|fueron|ser|estar|haber|tener|hacer|poder|decir|ir|ver|dar|saber|querer|llegar|pasar|deber|poner|parecer|quedar|hablar|llevar|dejar|seguir|encontrar|llamar|venir|pensar|salir|volver|tomar|conocer|vivir|sentir|tratar|mirar|contar|empezar|esperar|buscar|existir|entrar|trabajar|escribir|subir|perder|recibir|recordar|terminar|permitir|aparecer|conseguir|comenzar|servir|sacar|necesitar|mantener|resultar|leer|caer|cambiar|presentar|crear|abrir|considerar|oír|acabar|convertir|ganar|formar|traer|partir|morir|aceptar|realizar|suponer|comprender|lograr|explicar|preguntar|tocar|reconocer|estudiar|alcanzar|nacer|dirigir|romper|utilizar|mostrar|ocurrir|señalar|jugar|elegir|construir|ocurrir)\b/i
      if (commonSpanishWords.test(cleanText)) {
        return true
      }
    }

    // Check for French if it's in allowed languages
    if (allowedLanguages.includes("fr")) {
      const commonFrenchWords =
        /\b(le|la|les|de|du|des|et|à|un|une|il|elle|nous|vous|ils|elles|être|avoir|faire|aller|venir|voir|savoir|vouloir|pouvoir|dire|parler|prendre|mettre|donner|trouver|connaître|vivre|falloir|penser|devoir|laisser|passer|rester|entendre|sortir|revenir|arriver|porter|montrer|finir|commencer|appeler|arrêter|attendre|chercher|entrer|regarder|comprendre|continuer|couper|descendre|écrire|essayer|fermer|jouer|manger|ouvrir|partir|perdre|plaire|reprendre|reposer|rester|retourner|sentir|servir|sortir|suivre|tenir|tomber|tourner|travailler|tuer|utiliser)\b/i
      if (commonFrenchWords.test(cleanText)) {
        return true
      }
    }

    // Default: If we can't confidently detect, be conservative
    // If English is allowed, allow (to avoid blocking legitimate English tweets)
    // If only non-English is allowed, reject (to avoid false positives)
    return allowedLanguages.includes("en")
  }

  /**
   * Determine if an account is a company/brand vs individual person
   */
  private isCompanyOrBrandAccount(
    username: string,
    text: string,
    likes: number,
    retweets: number,
    replies: number,
  ): boolean {
    const usernameUpper = username.toUpperCase()
    const textLower = text.toLowerCase()

    // Common company/brand username patterns
    const companyUsernamePatterns = [
      // News and media outlets
      /^(CNN|BBC|NBC|ABC|CBS|FOX|MSNBC|ESPN|REUTERS|AP|NYT|WSJONLINE)$/i,
      /(NEWS|TIMES|POST|HERALD|TRIBUNE|JOURNAL|MAGAZINE|MEDIA|TV|RADIO)$/i,
      /(FINANCE|FINANCIAL|MONEY|BUSINESS|MARKET|TECH|INSIDER|DAILY)$/i,

      // Specific companies from user's examples
      /^(YAHOOFINANCE|ANTHROPICAI|MARKETWATCH|TECHINSIDER)$/i,

      // Tech companies and brands
      /^(APPLE|GOOGLE|MICROSOFT|AMAZON|META|FACEBOOK|TWITTER|TESLA|NETFLIX|UBER|AIRBNB)$/i,
      /^(ANTHROPIC|OPENAI|NVIDIA|AMD|INTEL|IBM|ORACLE|SALESFORCE|ADOBE|SHOPIFY)$/i,

      // Finance and crypto
      /^(JPMORGAN|GOLDMAN|MORGAN|CHASE|WELLS|CITIBANK|AMEX|VISA|MASTERCARD)$/i,
      /^(COINBASE|BINANCE|CRYPTO|BITCOIN|ETHEREUM|BLOCKCHAIN)$/i,

      // General business suffixes
      /(CORP|COMPANY|INC|LLC|LTD|GROUP|BRANDS|OFFICIAL|HQ|TEAM)$/i,
    ]

    // Check username patterns
    if (companyUsernamePatterns.some((pattern) => pattern.test(username))) {
      return true
    }

    // High follower threshold - companies typically have many followers
    // We'll use engagement as a proxy since we don't have direct follower count
    const totalEngagement = likes + retweets + replies

    // Very high engagement typically indicates large institutional accounts
    if (
      totalEngagement > this.BRAND_FILTER_CONFIG.HIGH_ENGAGEMENT_THRESHOLD &&
      (likes > this.BRAND_FILTER_CONFIG.LIKES_THRESHOLD ||
        retweets > this.BRAND_FILTER_CONFIG.RETWEETS_THRESHOLD)
    ) {
      // Additional checks for institutional language patterns
      const institutionalPatterns = [
        /\b(announces?|launches?|partnership|acquisition|investment|funding|rounds?)\b/i,
        /\b(company|corporation|inc\.|llc|ltd\.|official|team|staff)\b/i,
        /\b(breaking|exclusive|report|analysis|market|industry)\b/i,
        /\b(customers?|clients?|users?|subscribers?|followers?)\b/i,
      ]

      if (institutionalPatterns.some((pattern) => pattern.test(textLower))) {
        return true
      }
    }

    // Known individual exceptions - high-profile people who should be treated as individuals
    const knownIndividuals = [
      "ELONMUSK",
      "BILLGATES",
      "SUNDARPICHAI",
      "SATYANADELLA",
      "JEFFBEZOS",
      "SUNDARPICHAI",
      "TSTIVERS",
      "SAMA",
      "GARYMARC",
      "NAVAL",
      "PAULG",
    ]

    if (knownIndividuals.includes(usernameUpper)) {
      return false // These are individuals, not companies
    }

    // Marketing/promotional language patterns (often used by brands)
    const brandLanguagePatterns = [
      /\b(buy now|limited time|offer|discount|sale|promo|exclusive deal)\b/i,
      /\b(subscribe|follow us|join us|sign up|get started|learn more)\b/i,
      /\b(proud to announce|excited to share|thrilled to|pleased to)\b/i,
      /\b(our (team|company|product|service|customers|clients))\b/i,
    ]

    if (brandLanguagePatterns.some((pattern) => pattern.test(textLower))) {
      return true
    }

    // URL patterns that suggest corporate accounts
    if (
      textLower.includes("http") &&
      (textLower.includes(".com/press") ||
        textLower.includes("/news") ||
        textLower.includes("/blog") ||
        textLower.includes("investor") ||
        textLower.includes("corporate"))
    ) {
      return true
    }

    // Default to individual account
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
        const weekStart = new Date(now)
        weekStart.setDate(now.getDate() - now.getDay()) // Start of current week (Sunday)
        weekStart.setHours(0, 0, 0, 0)

        const nextWeek = new Date(weekStart)
        nextWeek.setDate(weekStart.getDate() + 7) // Next Sunday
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

  private smartPreFilter(
    tweetsData: Array<{ tweet: Tweet; memory: Memory }>,
  ): Array<{ tweet: Tweet; memory: Memory }> {
    const allowedLanguages = this.settings.allowedLanguages || ["en"]
    const agentTwitterUserId = (this.agentData.credentials.data as any)?.oauthData?.userId
    const agentUsername = this.credentials.username

    return tweetsData.filter(({ tweet, memory }) => {
      // Skip agent's own tweets to prevent self-reply
      if (
        (agentTwitterUserId && tweet.userId === agentTwitterUserId) ||
        (agentUsername && tweet.username?.toLowerCase() === agentUsername.toLowerCase())
      ) {
        logger.debug(`Filtered tweet ${tweet.id} - agent's own tweet (self-reply prevention)`)
        return false
      }

      const tweetLanguage = tweet.language?.toLowerCase()

      if (tweetLanguage) {
        if (!allowedLanguages.includes(tweetLanguage)) {
          logger.debug(`Filtered tweet ${tweet.id} - language '${tweet.language}' not allowed`)
          return false
        }
      } else {
        if (!this.isTextInAllowedLanguage(tweet.text || "", allowedLanguages)) {
          logger.debug(`Filtered tweet ${tweet.id} - text doesn't match allowed languages`)
          return false
        }
      }

      // Skip tweets with very low engagement

      if ((tweet.likes || 0) < 2 && (tweet.retweets || 0) < 1) {
        logger.debug(
          `Pre-filtered: Low engagement - @${tweet.username}: ${tweet.text?.substring(0, 50)}...`,
        )
        return false
      }

      // Skip retweets without added commentary
      if (tweet.text && tweet.text.startsWith("RT @") && tweet.text.indexOf(":") === -1) {
        logger.debug(`Pre-filtered: Simple retweet - ${tweet.text?.substring(0, 50)}...`)
        return false
      }

      // Skip promotional/spam patterns
      if (this.isSpamPattern(tweet.text || "")) {
        logger.debug(
          `Pre-filtered: Spam pattern - @${tweet.username}: ${tweet.text?.substring(0, 50)}...`,
        )
        return false
      }

      // Skip tweets from muted users (could be enhanced with user preferences)
      if (this.isMutedUser(tweet.username || "")) {
        logger.debug(`Pre-filtered: Muted user - @${tweet.username}`)
        return false
      }

      return true
    })
  }

  private isSpamPattern(text: string): boolean {
    const spamPatterns = [
      /follow.*back/i,
      /dm.*me/i,
      /check.*bio/i,
      /link.*in.*bio/i,
      /crypto.*trading/i,
      /forex.*signals/i,
      /make.*money/i,
      /\$\d+.*day/i,
      /click.*here/i,
      /free.*trial/i,
      /ca/i,
      /comment.*below/i,
      /like.*and.*share/i,
      /subscribe.*now/i,
      /to*get*this/i,
    ]

    return spamPatterns.some((pattern) => pattern.test(text))
  }

  private isMutedUser(username: string): boolean {
    // Basic implementation - could be enhanced with user preferences from database
    const mutedUsers = [
      "spam_account",
      "promotional_bot",
      // Add more as needed
    ]

    return mutedUsers.includes(username.toLowerCase())
  }

  // Convert memory object to Tweet format for batch processing
  private convertMemoryToTweet(memory: Memory): Tweet | null {
    if (!memory.platformId || !memory.content) {
      return null
    }

    let tweetText = memory.content
    let username = "unknown"
    let likes = 0
    let retweets = 0
    let replies = 0
    let userAvatar: string | undefined = undefined

    // Extract username and text
    const contentMatch = memory.content.match(
      /^@(\w+): ([\s\S]*?)\n\[(\d+) likes, (\d+) retweets, (\d+) replies\](\n\[avatar:([^\]]+)\])?$/,
    )

    if (contentMatch) {
      username = contentMatch[1]
      tweetText = contentMatch[2]
      likes = parseInt(contentMatch[3])
      retweets = parseInt(contentMatch[4])
      replies = parseInt(contentMatch[5])
      userAvatar = contentMatch[7] || undefined
    } else {
      // Fallback for old format - just extract username if present
      const usernameMatch = memory.content.match(/^@(\w+):/)
      if (usernameMatch) {
        username = usernameMatch[1]
        tweetText = memory.content.substring(usernameMatch[0].length).trim()

        const avatarMatch = memory.content.match(/\[avatar:([^\]]+)\]/)
        if (avatarMatch) {
          userAvatar = avatarMatch[1]
        }
      }
    }

    // Extract language from memory tags (stored as "lang:xx") or context
    let tweetLanguage: string | undefined = undefined
    if (memory.tags && Array.isArray(memory.tags)) {
      const langTag = memory.tags.find((tag: string) => tag.startsWith("lang:"))
      if (langTag) {
        tweetLanguage = langTag.replace("lang:", "")
        logger.info(
          `Extracted language '${tweetLanguage}' from memory tags for tweet ${memory.platformId}`,
          {
            tags: memory.tags,
            langTag: langTag,
          },
        )
      }
    }
    // Fallback to context if available (for newly created memories)
    if (!tweetLanguage && (memory as any).context?.language) {
      tweetLanguage = (memory as any).context.language
      logger.info(
        `Extracted language '${tweetLanguage}' from memory context for tweet ${memory.platformId}`,
      )
    }

    // Create Tweet object
    const tweet: Tweet = {
      id: memory.platformId,
      text: tweetText,
      userId: memory.targetUserId || "",
      username: username,
      likes: likes,
      retweets: retweets,
      replies: replies,
      language: tweetLanguage,
      hashtags: [],
      mentions: [],
      urls: [],
      photos: [],
      videos: [],
      thread: [],
      userAvatar: userAvatar,
      userFollowers: undefined,
      views: undefined,
      conversationId: memory.platformId,
      inReplyToStatusId: undefined,
      isReply: false,
      isRetweet: tweetText.startsWith("RT @"),
      isQuoted: false,
      quotedStatusId: undefined,
      permanentUrl: `https://twitter.com/${username}/status/${memory.platformId}`,
      timestamp: memory.createdAt?.getTime() || Date.now(),
      timeParsed: memory.createdAt || new Date(),
      poll: null,
    }

    return tweet
  }

  // Batch processing for multiple tweets
  private async batchScoreActionsForTweets(
    tweetsData: Array<{ tweet: Tweet; memory: Memory }>,
    character: any,
    modelSize: "small" | "large" = "small",
  ): Promise<Array<{ tweetIndex: number; actions: any[]; memory: Memory }>> {
    if (tweetsData.length === 0) {
      return []
    }

    // Check for daily topics (these override normal topic selection)
    const dailyTopics = getActiveDailyTopics(character.dailyTopics as any)
    if (dailyTopics) {
      logger.info(
        `✅ [BATCH] Using ${dailyTopics.length} daily topics for interaction scoring: ${dailyTopics.join(", ")}`,
      )
    } else {
      logger.info("⚠️ [BATCH] No active daily topics found, using normal topic selection")
    }

    // Build character context
    const bioText = character.bio || "No bio available"
    const styleText = character.style
      ? `All: ${character.style.all?.join(", ") || ""}\nPost: ${character.style.post?.join(", ") || ""}`
      : "No style defined"

    // Use daily topics if available, otherwise use normal topics
    const topicsText =
      dailyTopics && dailyTopics.length > 0
        ? dailyTopics.join(", ")
        : character.topics?.join(", ") || ""

    const batchPrompt = `You are ${character.name}, analyzing multiple tweets to decide engagement actions.

<character>
<bio>${bioText}</bio>
<style>${styleText}</style>
<topics>${topicsText}</topics>
<adjectives>${character.adjectives?.join(", ") || ""}</adjectives>
</character>

<tweets>
${tweetsData
  .map(
    (tweetData, i) => `
Tweet ${i + 1}:
Author: @${tweetData.tweet.username || "unknown"}
Text: "${tweetData.tweet.text || ""}"
Engagement: ${tweetData.tweet.likes || 0} likes, ${tweetData.tweet.retweets || 0} retweets, ${tweetData.tweet.replies || 0} replies
`,
  )
  .join("\n")}
</tweets>

<task>
For each tweet, provide action scores (1-10) and reasoning:
- Like: Simple appreciation/agreement
- Reply: Thoughtful response that adds value. CRITICAL: If you choose "reply", your content MUST start with @username (e.g., "@neetcode1 Great point about...")
- Repost: Amplify message to your audience
- Quote: Add your perspective/commentary
- None: No engagement needed
${dailyTopics && dailyTopics.length > 0 ? `\n\nIMPORTANT: You have daily topics set: ${dailyTopics.join(", ")}. Prioritize engagement with tweets related to these topics. Give higher scores (7+) to tweets about these topics, and lower scores (3-5) to unrelated tweets.` : ""}

IMPORTANT FOR REPLIES: Always start reply content with @username to tag the author (e.g., "@neetcode1 I agree with..."). This is required for Twitter replies!

Return analysis for all ${tweetsData.length} tweets in order. Focus on quality engagement that matches your character.
</task>`

    try {
      const response = await callLLM<z.infer<typeof batchActionSchema>>(batchPrompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: modelSize,
        maxTokens: Math.min(3000 + tweetsData.length * 200, 8000), // Scale with number of tweets
        temperature: 0.7,
        zodSchema: batchActionSchema,
      })

      if (!response?.tweetAnalyses) {
        logger.warn("Invalid response from batch LLM processing")
        // Fallback to "none" actions for all tweets
        return tweetsData.map((tweetData, index) => ({
          tweetIndex: index,
          actions: [{ type: "none", score: 0, reasoning: "Failed to analyze batch" }],
          memory: tweetData.memory,
        }))
      }

      // Convert LLM response to expected format
      return response.tweetAnalyses.map((analysis, index) => ({
        tweetIndex: analysis.tweetIndex,
        actions: [analysis.bestAction], // Convert single best action to array format
        memory: tweetsData[index]?.memory || tweetsData[0]?.memory, // Fallback safety
      }))
    } catch (error) {
      logger.error("Failed to batch process tweets:", error)

      // Fallback to individual processing for critical errors
      logger.info("Falling back to individual tweet processing")
      const results = []
      for (let i = 0; i < tweetsData.length; i++) {
        try {
          const actions = await this.scoreActionsForTweet(
            tweetsData[i].tweet,
            character,
            [], // Empty context for fallback
            undefined,
            modelSize,
          )
          results.push({
            tweetIndex: i,
            actions: actions,
            memory: tweetsData[i].memory,
          })
        } catch (individualError) {
          logger.error(`Failed to process individual tweet ${i}:`, individualError)
          results.push({
            tweetIndex: i,
            actions: [{ type: "none", score: 0, reasoning: "Processing failed" }],
            memory: tweetsData[i].memory,
          })
        }
      }
      return results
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

  /**
   * Generate variations for an existing reply action
   */
  async generateReplyVariations(
    actionId: string,
    existingContent: string,
  ): Promise<{ variations: any[] } | null> {
    try {
      // Get the existing action to extract tweet data
      const existingAction = await db.query.actionsTable.findFirst({
        where: eq(actionsTable.id, actionId),
      })

      if (!existingAction) {
        throw new Error(`Action not found: ${actionId}`)
      }

      if (existingAction.type !== "reply") {
        throw new Error(`Action ${actionId} is not a reply`)
      }

      const actionData = existingAction.data as any
      const tweetData = actionData.replyingTo

      // Get character data
      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available")
      }

      // Get context memories if available
      let contextMemories: Memory[] = []
      if (this.memoryAdapter) {
        try {
          const contextResult = await this.memoryAdapter.searchMemories({
            agentId: this.agentData.id,
            action: "knowledge",
            limit: 5,
            orderBy: "relevance",
            query: `Reply context for tweet: ${tweetData.text?.substring(0, 100)}`,
          })
          contextMemories = contextResult.memories
        } catch (error) {
          logger.warn("Failed to get context memories for reply variations:", error)
        }
      }

      // Generate reply with variations
      const replyResult = await this.generateReply(tweetData, character, contextMemories)

      // Prepare the new variations array with original as first element
      const newVariations = [
        {
          content: existingContent,
          thought: "Original version",
          style: "original",
          objectives: ["Primary reply following character voice and guidelines"],
          isOriginal: true,
        },
        ...replyResult.variations.slice(1), // Skip the original from generated variations
      ]

      // Update the existing action with new variations
      await db
        .update(actionsTable)
        .set({
          data: {
            ...actionData,
            variations: newVariations,
            selectedIndex: 0, // Reset to original
          },
        })
        .where(eq(actionsTable.id, actionId))

      return {
        variations: newVariations,
      }
    } catch (error) {
      logger.error("Failed to generate reply variations:", error)
      throw error
    }
  }

  /**
   * Generate variations for an existing quote action
   */
  async generateQuoteVariations(
    actionId: string,
    existingContent: string,
  ): Promise<{ variations: any[] } | null> {
    try {
      // Get the existing action to extract tweet data
      const existingAction = await db.query.actionsTable.findFirst({
        where: eq(actionsTable.id, actionId),
      })

      if (!existingAction) {
        throw new Error(`Action not found: ${actionId}`)
      }

      if (existingAction.type !== "quote") {
        throw new Error(`Action ${actionId} is not a quote`)
      }

      const actionData = existingAction.data as any
      const tweetData = actionData.quotedTweet

      // Get character data
      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available")
      }

      // Get context memories if available
      let contextMemories: Memory[] = []
      if (this.memoryAdapter) {
        try {
          const contextResult = await this.memoryAdapter.searchMemories({
            agentId: this.agentData.id,
            action: "knowledge",
            limit: 5,
            orderBy: "relevance",
            query: `Quote context for tweet: ${tweetData.text?.substring(0, 100)}`,
          })
          contextMemories = contextResult.memories
        } catch (error) {
          logger.warn("Failed to get context memories for quote variations:", error)
        }
      }

      // Generate quote with variations
      const quoteResult = await this.generateQuote(tweetData, character, contextMemories)

      // Prepare the new variations array with original as first element
      const newVariations = [
        {
          content: existingContent,
          thought: "Original version",
          style: "original",
          objectives: ["Primary quote following character voice and guidelines"],
          isOriginal: true,
        },
        ...quoteResult.variations.slice(1), // Skip the original from generated variations
      ]

      // Update the existing action with new variations
      await db
        .update(actionsTable)
        .set({
          data: {
            ...actionData,
            variations: newVariations,
            selectedIndex: 0, // Reset to original
          },
        })
        .where(eq(actionsTable.id, actionId))

      return {
        variations: newVariations,
      }
    } catch (error) {
      logger.error("Failed to generate quote variations:", error)
      throw error
    }
  }
}
