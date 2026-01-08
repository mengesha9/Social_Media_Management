import {
  PooledTweet,
  Tweet,
  TwitterAgentSettings,
  TwitterCredentials,
  agentUserLogsTable,
  db,
} from "@squib/db"
import logger from "@squib/logger"
import { TwitterRateLimitError } from "@squib/twitter-oauth"
import { CONFIG } from "../../config"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { FullTwitterAgent } from "../../types/agent"
import { AgentProxyConfig } from "../../utils/getAgentProxy"
import { TimelinePoolManager } from "../../utils/TimelinePoolManager"
import { TwitterClient } from "./client"
import {
  FollowingTimelineApiResponse,
  HomeTimelineApiResponse,
  TimelineResponse,
} from "./fetch-types"

export class TwitterFetchClient {
  private agentData: FullTwitterAgent
  private settings: TwitterAgentSettings
  private credentials: TwitterCredentials
  private memoryAdapter: MemoryAdapter | null = null
  private runtime: SigmaRuntime
  private isRunning: boolean = false
  private fetchInterval: NodeJS.Timeout | null = null
  private periodicFetchEnabled: boolean
  private timelinePoolManager: TimelinePoolManager

  // Cursor management for pagination
  private homeCursor: string | null = null
  private followingCursor: string | null = null

  // Seen tweets tracking to avoid duplicates
  private seenTweetIds: Set<string> = new Set()

  // Error handling and retry state
  private lastFetchError: Date | null = null
  private isInRetryMode: boolean = false
  private retryCount: number = 0
  private customCooldownPeriod: number = CONFIG.twitter.fetchRetryDelay

  private readonly FETCH_INTERVAL_MS = 2 * 60 * 60 * 1000 // 2 hours - reduced frequency to limit API usage
  private readonly MAX_TWEETS_PER_FETCH = 10 // 10 posts every 2 hours per platform user (across all their agents)

  constructor(agentData: FullTwitterAgent, runtime: SigmaRuntime, proxyConfig?: AgentProxyConfig) {
    this.agentData = agentData
    this.settings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.runtime = runtime
    this.timelinePoolManager = TimelinePoolManager.getInstance()

    // Use config to determine if passive timeline fetching is enabled
    this.periodicFetchEnabled = CONFIG.twitter.passiveTimelineFetching
  }

  async initialize(): Promise<void> {
    try {
      // Initialize memory system
      this.memoryAdapter = new MemoryAdapter()

      // Load previously seen tweets from memory to avoid reprocessing
      await this.loadSeenTweetIds()

      logger.info(
        `TwitterFetchClient initialized for agent ${this.agentData.id} (${this.credentials.username})`,
      )
    } catch (error) {
      logger.error("Failed to initialize TwitterFetchClient:", error)
      throw error
    }
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn("TwitterFetchClient is already running")
      return
    }

    this.isRunning = true
    logger.info(
      `Starting TwitterFetchClient with ${this.periodicFetchEnabled ? "periodic" : "manual"} fetching...`,
    )
    logger.info(
      `Timeline fetch interval: ${this.FETCH_INTERVAL_MS / 1000 / 60} minutes, Max tweets per fetch: ${this.MAX_TWEETS_PER_FETCH}`,
    )

    if (this.periodicFetchEnabled) {
      // Initial fetch (dont await it)
      logger.info("Triggering initial timeline fetch...")
      this.fetchTimelines()
    }

    // Set up periodic fetching
    if (this.periodicFetchEnabled) {
      logger.info(
        `Setting up periodic timeline fetching every ${this.FETCH_INTERVAL_MS / 1000 / 60} minutes`,
      )
      this.fetchInterval = setInterval(async () => {
        try {
          logger.info("🔄 Periodic timeline fetch triggered")
          await this.fetchTimelines()
        } catch (error) {
          logger.error("Error during scheduled timeline fetch:", error)
        }
      }, this.FETCH_INTERVAL_MS)
    }

    logger.info("TwitterFetchClient started successfully")
  }

  async stop(): Promise<void> {
    this.isRunning = false

    if (this.fetchInterval) {
      clearInterval(this.fetchInterval)
      this.fetchInterval = null
    }

    logger.info("TwitterFetchClient stopped")
  }

  private async fetchTimelines(): Promise<void> {
    logger.info("📥 Starting timeline fetch cycle...")

    // 1. Try to use pooled data FIRST to minimize API calls
    const usedPoolData = await this.tryUsePooledData(115) // 115 mins max age
    if (usedPoolData) {
      logger.info("✅ Used pooled data, skipping API fetch.")
      return
    }

    // 2. Check if timeline fetching is allowed (hot refresh detection)
    const isAllowed = await this.timelinePoolManager.isTimelineFetchAllowed()
    if (!isAllowed) {
      logger.info(
        "🔥 Timeline fetch blocked due to hot refresh cooldown and no pooled data available",
      )
      return
    }

    // 3. Check if we're in cooldown period after an error
    if (this.lastFetchError) {
      const timeSinceError = Date.now() - this.lastFetchError.getTime()
      if (timeSinceError < this.customCooldownPeriod) {
        logger.info(
          `⏳ Still in cooldown period, ${Math.round((this.customCooldownPeriod - timeSinceError) / 1000)}s remaining, no pooled data available`,
        )
        return
      }

      // Reset error state after cooldown
      this.lastFetchError = null
      this.isInRetryMode = false
      this.retryCount = 0
      this.customCooldownPeriod = CONFIG.twitter.fetchRetryDelay // Reset to normal
      logger.info("✅ Cooldown period ended, resuming timeline fetching")
    }

    if (!this.settings.timelines || this.settings.timelines.length === 0) {
      logger.info("⚠️ No timelines configured, skipping fetch")
      return
    }

    const enabledTimelines = this.settings.timelines.filter((t) => t.enabled)
    logger.debug(
      `📋 Found ${enabledTimelines.length} enabled timeline(s): ${enabledTimelines.map((t) => t.name).join(", ")}`,
    )

    if (enabledTimelines.length === 0) {
      logger.debug("No enabled timelines, skipping fetch")
      return
    }

    // 4. Check if this platform user has already fetched recently (per-user rate limit across all agents)
    if (this.agentData.userId) {
      const userFetchedRecently = await this.timelinePoolManager.hasPlatformUserFetchedRecently(
        this.agentData.userId,
        120, // 2 hours
      )
      if (userFetchedRecently) {
        logger.info(
          `⏳ Platform user has already fetched within 2 hours (across all agents), skipping API call`,
        )
        return
      }
    }

    // 5. Perform API fetch since no pooled data was available and user hasn't fetched recently
    try {
      const promises: Promise<void>[] = []

      for (const timeline of enabledTimelines) {
        if (timeline.name === "home") {
          promises.push(this.fetchHomeTimeline())
        } else if (timeline.name === "following") {
          // Skip following timeline - it uses the same API endpoint as home timeline
          // This prevents hitting rate limits by making duplicate calls
          logger.debug("👥 Skipping following timeline (same as home timeline in API v2)")
        }
      }

      if (promises.length > 0) {
        const results = await Promise.allSettled(promises)

        // Check if any fetch failed
        const failures = results.filter((result) => result.status === "rejected")
        if (failures.length > 0) {
          throw new Error(
            `${failures.length} timeline fetch(es) failed: ${failures.map((f) => (f as PromiseRejectedResult).reason.message).join(", ")}`,
          )
        }
      }
    } catch (error) {
      await this.handleFetchError(error as Error)
    }
  }

  private async handleFetchError(error: Error): Promise<void> {
    this.retryCount++

    const errorMessage = error.message.toLowerCase()
    const isTwitterRateLimitError = error instanceof TwitterRateLimitError
    const isRateLimitError =
      isTwitterRateLimitError ||
      errorMessage.includes("rate limit exceeded") ||
      errorMessage.includes("too many requests") ||
      errorMessage.includes("429") ||
      errorMessage.includes("usage cap exceeded") ||
      errorMessage.includes("monthly product cap") ||
      errorMessage.includes("quota exceeded")

    const cooldownPeriod = isRateLimitError ? 15 * 60 * 1000 : CONFIG.twitter.fetchRetryDelay // 15 minutes for rate limits, normal for others

    if (isRateLimitError) {
      const resetInfo =
        isTwitterRateLimitError && error.resetAt
          ? ` (resets at ${new Date(error.resetAt).toISOString()})`
          : ""
      logger.warn(`Timeline fetch rate limited (attempt ${this.retryCount})${resetInfo}:`, error)
    } else {
      logger.error(`Timeline fetch error (attempt ${this.retryCount}):`, error)
    }

    if (isRateLimitError && this.retryCount === 1) {
      try {
        await db.insert(agentUserLogsTable).values({
          agentId: this.agentData.id,
          level: "warn",
          data: {
            message:
              "Your agent has been taking too many actions and will chill out for a bit. We're temporarily pausing timeline fetching to avoid rate limits.",
            code: 429,
            hasAction: false,
            data: {
              type: "rate_limit",
              platform: "twitter",
              operation: "fetch",
              cooldownMinutes: 15,
              timestamp: new Date().toISOString(),
            },
          },
        })
      } catch (logError) {
        logger.error("Failed to log rate limit error to agentUserLogsTable:", logError)
      }
    }

    if (this.retryCount <= CONFIG.twitter.maxFetchRetries) {
      logger.info(
        `Retrying fetch after ${isRateLimitError ? "15-minute" : "normal"} cooldown period (${cooldownPeriod / 1000}s)`,
      )
      this.lastFetchError = new Date()
      this.isInRetryMode = true

      // Store the custom cooldown period
      this.customCooldownPeriod = cooldownPeriod
    } else {
      if (isRateLimitError) {
        logger.warn(
          `Maximum fetch retries (${CONFIG.twitter.maxFetchRetries}) exceeded for rate limit, will try again on next interval`,
        )
      } else {
        logger.error(
          `Maximum fetch retries (${CONFIG.twitter.maxFetchRetries}) exceeded, will try again on next interval`,
        )
      }
      this.lastFetchError = new Date()
      this.isInRetryMode = false
      this.retryCount = 0
      this.customCooldownPeriod = cooldownPeriod
    }
  }

  private async fetchHomeTimeline(): Promise<void> {
    logger.debug("🏠 Fetching home timeline using OAuth API v2...")

    const twitterClient = this.runtime.getPlatformClient() as TwitterClient

    // Use OAuth client for timeline fetching
    if (twitterClient.isUsingOAuth()) {
      const oauthClient = twitterClient.getOAuthClient()
      if (!oauthClient) {
        throw new Error("OAuth client not available")
      }

      try {
        const response = await oauthClient.getHomeTimeline(
          this.MAX_TWEETS_PER_FETCH,
          this.homeCursor || undefined,
        )

        if (!response.data || !Array.isArray(response.data)) {
          logger.warn("No tweets found in home timeline response", {
            hasData: !!response.data,
            dataType: typeof response.data,
            responseKeys: Object.keys(response),
            errors: response.errors,
            meta: response.meta,
            rateLimitRemaining: response.rateLimit?.remaining,
            rateLimitReset: response.rateLimit?.reset,
          })
          return
        }

        const parsedResponse = this.parseOAuthTimelineResponse(response, "home")
        await this.processTimelineResponse(parsedResponse, "home")

        logger.info(`✅ Fetched ${parsedResponse.tweets.length} tweets from home timeline`)

        // Store in timeline pool for sharing with other agents
        const pooledTweets = this.convertToPooledTweets(parsedResponse.tweets)
        await this.timelinePoolManager.storeTimelineData(
          this.agentData.id,
          this.credentials.username,
          "home",
          pooledTweets,
        )

        // Log detailed info about each tweet
        parsedResponse.tweets.forEach((tweet, index) => {
          logger.info(
            `📄 Tweet ${index + 1}: @${tweet.username} - "${tweet.text?.substring(0, 100)}${tweet.text && tweet.text.length > 100 ? "..." : ""}" [${tweet.likes} likes, ${tweet.retweets} retweets, ${tweet.replies} replies]`,
          )
        })
      } catch (error) {
        if (error instanceof TwitterRateLimitError) {
          throw error
        }
        const errorMessage = (error as Error).message
        if (
          errorMessage.includes("Too Many Requests") ||
          errorMessage.includes("429") ||
          errorMessage.includes("Usage cap exceeded") ||
          errorMessage.includes("Monthly product cap")
        ) {
          throw new Error(`Rate limit exceeded - will retry in 15 minutes: ${errorMessage}`)
        }
        throw new Error(`home timeline API error: ${errorMessage}`)
      }
    } else {
      throw new Error(
        "OAuth credentials required for timeline fetching. Cookie-based authentication is deprecated.",
      )
    }
  }

  private async fetchFollowingTimeline(): Promise<void> {
    logger.info("👥 Following timeline uses same API as home timeline for OAuth")

    const twitterClient = this.runtime.getPlatformClient() as TwitterClient

    // Use OAuth client for timeline fetching
    if (twitterClient.isUsingOAuth()) {
      const oauthClient = twitterClient.getOAuthClient()
      if (!oauthClient) {
        throw new Error("OAuth client not available")
      }

      try {
        // Note: Twitter API v2 doesn't have a separate "following" timeline
        // The reverse_chronological timeline shows tweets from followed accounts
        const response = await oauthClient.getHomeTimeline(
          this.MAX_TWEETS_PER_FETCH,
          this.followingCursor || undefined,
        )

        if (!response.data || !Array.isArray(response.data)) {
          logger.warn("No tweets found in following timeline response")
          return
        }

        const parsedResponse = this.parseOAuthTimelineResponse(response, "following")
        await this.processTimelineResponse(parsedResponse, "following")

        logger.info(`✅ Fetched ${parsedResponse.tweets.length} tweets from following timeline`)

        // Log detailed info about each tweet
        parsedResponse.tweets.forEach((tweet, index) => {
          logger.info(
            `📄 Tweet ${index + 1}: @${tweet.username} - "${tweet.text?.substring(0, 100)}${tweet.text && tweet.text.length > 100 ? "..." : ""}" [${tweet.likes} likes, ${tweet.retweets} retweets, ${tweet.replies} replies]`,
          )
        })
      } catch (error) {
        if (error instanceof TwitterRateLimitError) {
          throw error
        }
        const errorMessage = (error as Error).message
        if (
          errorMessage.includes("Too Many Requests") ||
          errorMessage.includes("429") ||
          errorMessage.includes("Usage cap exceeded") ||
          errorMessage.includes("Monthly product cap")
        ) {
          throw new Error(`Rate limit exceeded - will retry in 15 minutes: ${errorMessage}`)
        }
        throw new Error(`following timeline API error: ${errorMessage}`)
      }
    } else {
      throw new Error(
        "OAuth credentials required for timeline fetching. Cookie-based authentication is deprecated.",
      )
    }
  }

  private parseTimelineResponse(
    data: HomeTimelineApiResponse | FollowingTimelineApiResponse,
  ): TimelineResponse {
    const instructions = data?.data?.home?.home_timeline_urt?.instructions
    if (!instructions) {
      logger.warn("No instructions found in timeline response")
      return { tweets: [] }
    }

    const tweets: Tweet[] = []
    let nextCursor: string | undefined

    for (const instruction of instructions) {
      if (instruction.type === "TimelineAddEntries") {
        let duplicateTweetCount = 0
        for (const entry of instruction.entries ?? []) {
          // Parse cursor for pagination
          if (entry.content?.cursorType === "Bottom") {
            nextCursor = entry.content.value
          }

          // Parse tweet data
          const tweetResult = entry.content?.itemContent?.tweet_results?.result
          if (tweetResult) {
            const tweet = this.parseTweetFromResult(tweetResult)
            if (tweet && tweet.id) {
              if (this.seenTweetIds.has(tweet.id)) {
                duplicateTweetCount++
                continue
              }
              tweets.push(tweet)
            }
          }
        }
        if (duplicateTweetCount > 0) {
          logger.info(`Skipped ${duplicateTweetCount} duplicate tweets in most recent instruction`)
        }
      }
    }

    return { tweets, next: nextCursor }
  }

  private parseTweetFromResult(result: any): Tweet | null {
    try {
      const legacy = result.legacy || result.tweet?.legacy
      if (!legacy) return null

      const userAvatar =
        result.core?.user_results?.result?.legacy?.profile_image_url_https ||
        result.quoted_status_result?.result?.core?.user_results?.result?.legacy
          ?.profile_image_url_https ||
        result.retweeted_status_result?.result?.core?.user_results?.result?.legacy
          ?.profile_image_url_https

      const username = result.core?.user_results?.result?.legacy?.screen_name

      // Basic tweet data
      const tweet: Tweet = {
        id: legacy.id_str,
        text: legacy.full_text || legacy.text,
        hashtags: legacy.entities?.hashtags?.map((h: any) => h.text) || [],
        mentions:
          legacy.entities?.user_mentions?.map((m: any) => ({
            id: m.id_str,
            username: m.screen_name,
            name: m.name,
          })) || [],
        urls: legacy.entities?.urls?.map((u: any) => u.expanded_url || u.url) || [],
        photos: [],
        videos: [],
        thread: [],
        userId: legacy.user_id_str,
        username: username,
        userAvatar: userAvatar,
        userFollowers: result.core?.user_results?.result?.legacy?.followers_count,
        likes: legacy.favorite_count,
        retweets: legacy.retweet_count,
        replies: legacy.reply_count,
        views: result.views?.count ? parseInt(result.views.count) : undefined,
        conversationId: legacy.conversation_id_str,
        inReplyToStatusId: legacy.in_reply_to_status_id_str,
        isReply: !!legacy.in_reply_to_status_id_str,
        isRetweet: !!legacy.retweeted_status_id_str,
        isQuoted: !!legacy.quoted_status_id_str,
        quotedStatusId: legacy.quoted_status_id_str,
        permanentUrl: `https://twitter.com/${result.core?.user_results?.result?.legacy?.screen_name}/status/${legacy.id_str}`,
        timestamp: legacy.created_at ? new Date(legacy.created_at).getTime() : Date.now(),
        timeParsed: legacy.created_at ? new Date(legacy.created_at) : new Date(),
        poll: null,
      }

      // Parse media
      if (legacy.entities?.media) {
        for (const media of legacy.entities.media) {
          if (media.type === "photo") {
            tweet.photos.push({
              id: media.id_str,
              url: media.media_url_https,
              alt_text: media.ext_alt_text,
            })
          } else if (media.type === "video" || media.type === "animated_gif") {
            tweet.videos.push({
              id: media.id_str,
              preview: media.media_url_https,
              url: media.video_info?.variants?.[0]?.url,
            })
          }
        }
      }

      return tweet
    } catch (error) {
      logger.error("Failed to parse tweet from result:", error)
      return null
    }
  }

  private async processTimelineResponse(
    response: TimelineResponse,
    timelineType: "home" | "following",
  ): Promise<void> {
    if (response.tweets.length === 0) {
      return
    }

    // Update cursor for pagination
    if (response.next) {
      if (timelineType === "home") {
        this.homeCursor = response.next
      } else {
        this.followingCursor = response.next
      }
    }

    // Store tweets in memory and track seen IDs
    for (const tweet of response.tweets) {
      if (tweet.id && !this.seenTweetIds.has(tweet.id)) {
        this.seenTweetIds.add(tweet.id)
        await this.storeTweetInMemory(tweet, timelineType)
      }
    }

    // Persist seen tweet IDs
    await this.saveSeenTweetIds()
  }

  /**
   * Parse OAuth API v2 timeline response (different format from GraphQL)
   */
  private parseOAuthTimelineResponse(response: any, timelineType: string): TimelineResponse {
    logger.debug(`Parsing OAuth API v2 response for ${timelineType} timeline`)

    if (!response.data || !Array.isArray(response.data)) {
      logger.warn("Invalid OAuth timeline response format")
      return { tweets: [], next: undefined }
    }

    const tweets: Tweet[] = []
    const users = response.includes?.users || []

    // Create user lookup map
    const userMap = new Map()
    users.forEach((user: any) => {
      userMap.set(user.id, user)
    })

    for (const tweetData of response.data) {
      const author = userMap.get(tweetData.author_id)

      if (!author) {
        logger.debug(`Skipping tweet ${tweetData.id} - author not found`)
        continue
      }

      const tweet: Tweet = {
        id: tweetData.id,
        text: tweetData.text || "",
        userId: tweetData.author_id,
        username: author.username,
        userAvatar: author.profile_image_url,
        userFollowers: author.public_metrics?.followers_count,

        // Metrics from API v2 format
        retweets: tweetData.public_metrics?.retweet_count || 0,
        likes: tweetData.public_metrics?.like_count || 0,
        replies: tweetData.public_metrics?.reply_count || 0,
        views: tweetData.public_metrics?.impression_count,

        // Language from API
        language: tweetData.lang || undefined,

        // Media and content
        photos: [],
        videos: [],
        thread: [],
        urls: [],
        mentions: [],
        hashtags: [],

        // Timeline metadata
        conversationId: tweetData.conversation_id,
        inReplyToStatusId: tweetData.in_reply_to_user_id, // Note: API v2 uses user_id not status_id
        isReply: !!tweetData.in_reply_to_user_id,
        isRetweet:
          tweetData.referenced_tweets?.some((ref: any) => ref.type === "retweeted") || false,
        isQuoted: tweetData.referenced_tweets?.some((ref: any) => ref.type === "quoted") || false,
        quotedStatusId: tweetData.referenced_tweets?.find((ref: any) => ref.type === "quoted")?.id,

        // Timestamps
        timestamp: new Date(tweetData.created_at).getTime(),
        timeParsed: new Date(tweetData.created_at),

        // URL and misc
        permanentUrl: `https://twitter.com/${author.username}/status/${tweetData.id}`,
        poll: null,
      }

      tweets.push(tweet)
    }

    // API v2 pagination
    const nextToken = response.meta?.next_token || undefined

    logger.info(`Parsed ${tweets.length} tweets from OAuth API v2 response`)

    return {
      tweets,
      next: nextToken,
    }
  }

  private async storeTweetInMemory(
    tweet: Tweet,
    timelineType: "home" | "following",
  ): Promise<void> {
    if (!this.memoryAdapter || !tweet.id) return

    try {
      // Create a simple memory just to track that we've seen this tweet
      // Include important metadata in the content for the interaction client
      // Format: @username: text\n[likes, retweets, replies]\n[avatar:URL]
      const avatarPart = tweet.userAvatar ? `\n[avatar:${tweet.userAvatar}]` : ""
      const enrichedContent = `@${tweet.username}: ${tweet.text || ""}\n[${tweet.likes || 0} likes, ${tweet.retweets || 0} retweets, ${tweet.replies || 0} replies]${avatarPart}`

      const tags = ["timeline", timelineType, "fetched", `@${tweet.username}`]
      if (tweet.language) {
        tags.push(`lang:${tweet.language.toLowerCase()}`)
      }

      await this.memoryAdapter.createMemory({
        agentId: this.agentData.id,
        action: "fetch",
        content: enrichedContent,
        platform: "twitter",
        platformId: tweet.id,
        targetUserId: tweet.userId,
        status: "pending",
        context: {
          userContent: tweet.text || "",
          topic: timelineType,
          characterName: tweet.username,
          language: tweet.language,
        },
        tags: tags,
      })
    } catch (error) {
      logger.error(`Failed to store tweet ${tweet.id} in memory:`, error)
    }
  }

  private async loadSeenTweetIds(): Promise<void> {
    if (!this.memoryAdapter) return

    try {
      // First try to load from cache for quick startup
      const cacheKey = `seen_tweet_ids_${this.agentData.id}`
      const cachedIds = await this.runtime.getCache<string[]>(cacheKey)

      if (cachedIds && Array.isArray(cachedIds)) {
        this.seenTweetIds = new Set(cachedIds)
        logger.debug(`Loaded ${this.seenTweetIds.size} seen tweet IDs from cache`)
      } else {
        // If no cache, load recent tweet IDs from memories
        const pendingMemories = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          action: "fetch",
          platform: "twitter",
          status: "pending",
          createdAfter: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
          limit: 10000,
        })
        const executedMemories = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          action: "fetch",
          platform: "twitter",
          status: "executed",
          createdAfter: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
          limit: 10000,
        })

        for (const memory of pendingMemories.memories) {
          if (memory.platformId) {
            this.seenTweetIds.add(memory.platformId)
          }
        }

        for (const memory of executedMemories.memories) {
          if (memory.platformId) {
            this.seenTweetIds.add(memory.platformId)
          }
        }

        logger.debug(`Loaded ${this.seenTweetIds.size} seen tweet IDs from memories`)
      }
    } catch (error) {
      logger.warn("Failed to load seen tweet IDs:", error)
    }
  }

  private async saveSeenTweetIds(): Promise<void> {
    try {
      const cacheKey = `seen_tweet_ids_${this.agentData.id}`
      const idsArray = Array.from(this.seenTweetIds)

      // Only keep the most recent 10,000 IDs to prevent unlimited growth
      const recentIds = idsArray.slice(-10000)
      this.seenTweetIds = new Set(recentIds)

      // Cache for 7 days
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      await this.runtime.setCache(cacheKey, recentIds, expiresAt)

      logger.debug(`Saved ${recentIds.length} seen tweet IDs to cache`)
    } catch (error) {
      logger.warn("Failed to save seen tweet IDs to cache:", error)
    }
  }

  // Public method to manually trigger a fetch
  async triggerFetch(): Promise<void> {
    if (!this.isRunning) {
      throw new Error("TwitterFetchClient is not running")
    }

    await this.fetchTimelines()
  }

  // Public method to get stats
  getStats(): {
    isRunning: boolean
    seenTweetCount: number
    homeCursor: string | null
    followingCursor: string | null
    lastFetchError: Date | null
    isInRetryMode: boolean
    retryCount: number
  } {
    return {
      isRunning: this.isRunning,
      seenTweetCount: this.seenTweetIds.size,
      homeCursor: this.homeCursor,
      followingCursor: this.followingCursor,
      lastFetchError: this.lastFetchError,
      isInRetryMode: this.isInRetryMode,
      retryCount: this.retryCount,
    }
  }

  /**
   * Try to use pooled timeline data instead of making API calls
   * @param maxAgeMinutes - Maximum age of pooled data to accept (default 115 mins to align with 2hr fetch interval)
   * @returns true if pooled data was successfully used, false otherwise
   */
  private async tryUsePooledData(maxAgeMinutes: number = 115): Promise<boolean> {
    if (!this.settings.timelines || this.settings.timelines.length === 0) {
      return false
    }

    const enabledTimelines = this.settings.timelines.filter((t) => t.enabled)
    let usedPooledData = false

    for (const timeline of enabledTimelines) {
      if (timeline.name === "home") {
        const pooledData = await this.timelinePoolManager.getPooledTimelineData(
          "home",
          maxAgeMinutes,
        )

        if (pooledData) {
          logger.info(
            `🔄 Using pooled home timeline data from @${pooledData.sourceUsername} (${pooledData.tweets.length} tweets)`,
          )

          // Convert pooled tweets back to Tweet format and process them
          const tweets = this.convertFromPooledTweets(pooledData.tweets)
          const timelineResponse: TimelineResponse = { tweets }
          await this.processTimelineResponse(timelineResponse, "home")

          // Track that this agent used the pooled data
          await this.timelinePoolManager.trackPoolUsage(pooledData.poolId, this.agentData.id)
          usedPooledData = true
        } else {
          logger.info("📭 No fresh pooled home timeline data available")
        }
      } else if (timeline.name === "following") {
        const pooledData = await this.timelinePoolManager.getPooledTimelineData(
          "following",
          maxAgeMinutes,
        )

        if (pooledData) {
          logger.info(
            `🔄 Using pooled following timeline data from @${pooledData.sourceUsername} (${pooledData.tweets.length} tweets)`,
          )

          const tweets = this.convertFromPooledTweets(pooledData.tweets)
          const timelineResponse: TimelineResponse = { tweets }
          await this.processTimelineResponse(timelineResponse, "following")

          await this.timelinePoolManager.trackPoolUsage(pooledData.poolId, this.agentData.id)
          usedPooledData = true
        } else {
          logger.info("📭 No fresh pooled following timeline data available")
        }
      }
    }

    return usedPooledData
  }

  /**
   * Convert Tweet objects to PooledTweet format for storage
   */
  private convertToPooledTweets(tweets: Tweet[]): PooledTweet[] {
    return tweets.map((tweet) => ({
      id: tweet.id || "",
      text: tweet.text || "",
      userId: tweet.userId || "",
      username: tweet.username || "",
      userAvatar: tweet.userAvatar,
      userFollowers: tweet.userFollowers,

      retweets: tweet.retweets || 0,
      likes: tweet.likes || 0,
      replies: tweet.replies || 0,
      views: tweet.views,

      photos: tweet.photos || [],
      videos: tweet.videos || [],
      urls: tweet.urls || [],
      mentions: (tweet.mentions || []).map((mention) => ({
        id: mention.id,
        username: mention.username || mention.id, // fallback to id if username missing
        name: mention.name || mention.username || mention.id, // fallback chain
      })),
      hashtags: tweet.hashtags || [],

      conversationId: tweet.conversationId,
      inReplyToStatusId: tweet.inReplyToStatusId,
      isReply: tweet.isReply || false,
      isRetweet: tweet.isRetweet || false,
      isQuoted: tweet.isQuoted || false,
      quotedStatusId: tweet.quotedStatusId,

      timestamp: tweet.timestamp || Date.now(),
      timeParsed: tweet.timeParsed || new Date(),

      permanentUrl: tweet.permanentUrl || "",
      poll: tweet.poll,
    }))
  }

  /**
   * Convert PooledTweet objects back to Tweet format
   */
  private convertFromPooledTweets(pooledTweets: PooledTweet[]): Tweet[] {
    return pooledTweets.map(
      (pooledTweet) =>
        ({
          id: pooledTweet.id,
          text: pooledTweet.text,
          userId: pooledTweet.userId,
          username: pooledTweet.username,
          userAvatar: pooledTweet.userAvatar,
          userFollowers: pooledTweet.userFollowers,

          retweets: pooledTweet.retweets,
          likes: pooledTweet.likes,
          replies: pooledTweet.replies,
          views: pooledTweet.views,

          photos: pooledTweet.photos,
          videos: pooledTweet.videos,
          urls: pooledTweet.urls,
          mentions: pooledTweet.mentions,
          hashtags: pooledTweet.hashtags,
          thread: [], // Not stored in pooled format

          conversationId: pooledTweet.conversationId,
          inReplyToStatusId: pooledTweet.inReplyToStatusId,
          isReply: pooledTweet.isReply,
          isRetweet: pooledTweet.isRetweet,
          isQuoted: pooledTweet.isQuoted,
          quotedStatusId: pooledTweet.quotedStatusId,

          timestamp: pooledTweet.timestamp,
          timeParsed: pooledTweet.timeParsed,

          permanentUrl: pooledTweet.permanentUrl,
          poll: pooledTweet.poll,
        }) as Tweet,
    )
  }
}
