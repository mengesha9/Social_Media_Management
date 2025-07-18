import logger from "@squib/logger"
import { FullTwitterAgent } from "../../types/agent"
import { Tweet, TwitterAgentSettings, TwitterCredentials } from "@squib/db"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import { TwitterClient } from "./client"
import { CONFIG } from "../../config"
import {
  FollowingTimelineApiResponse,
  HomeTimelineApiResponse,
  TimelineResponse,
} from "./fetch-types"
import { getTimelineFromTwitter } from "./utils"
import { AgentProxyConfig } from "../../utils/getAgentProxy"

export class TwitterFetchClient {
  private agentData: FullTwitterAgent
  private settings: TwitterAgentSettings
  private credentials: TwitterCredentials
  private memoryAdapter: MemoryAdapter | null = null
  private runtime: SigmaRuntime
  private isRunning: boolean = false
  private fetchInterval: NodeJS.Timeout | null = null
  private periodicFetchEnabled: boolean

  // Cursor management for pagination
  private homeCursor: string | null = null
  private followingCursor: string | null = null

  // Seen tweets tracking to avoid duplicates
  private seenTweetIds: Set<string> = new Set()

  // Error handling and retry state
  private lastFetchError: Date | null = null
  private isInRetryMode: boolean = false
  private retryCount: number = 0

  private readonly FETCH_INTERVAL_MS = 15 * 60 * 1000 // 10 minutes
  private readonly MAX_TWEETS_PER_FETCH = 20

  constructor(agentData: FullTwitterAgent, runtime: SigmaRuntime, proxyConfig?: AgentProxyConfig) {
    this.agentData = agentData
    this.settings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.runtime = runtime

    // Use config to determine if passive timeline fetching is enabled
    this.periodicFetchEnabled = CONFIG.twitter.passiveTimelineFetching
  }

  async initialize(): Promise<void> {
    try {
      // Initialize memory system
      this.memoryAdapter = new MemoryAdapter()

      // Load previously seen tweets from memory to avoid reprocessing
      await this.loadSeenTweetIds()

      logger.info(`TwitterFetchClient initialized for agent ${this.agentData.id}`)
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
    logger.info("Starting TwitterFetchClient...")

    if (this.periodicFetchEnabled) {
      // Initial fetch (dont await it)
      this.fetchTimelines()
    }

    // Set up periodic fetching
    if (this.periodicFetchEnabled) {
      this.fetchInterval = setInterval(async () => {
        try {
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
    // Check if we're in cooldown period after an error
    if (this.lastFetchError) {
      const timeSinceError = Date.now() - this.lastFetchError.getTime()
      if (timeSinceError < CONFIG.twitter.fetchRetryDelay) {
        logger.debug(
          `Still in cooldown period, ${Math.round((CONFIG.twitter.fetchRetryDelay - timeSinceError) / 1000)}s remaining`,
        )
        return
      }

      // Reset error state after cooldown
      this.lastFetchError = null
      this.isInRetryMode = false
      this.retryCount = 0
      logger.info("Cooldown period ended, resuming timeline fetching")
    }

    if (!this.settings.timelines || this.settings.timelines.length === 0) {
      logger.debug("No timelines configured, skipping fetch")
      return
    }

    const enabledTimelines = this.settings.timelines.filter((t) => t.enabled)
    if (enabledTimelines.length === 0) {
      logger.debug("No enabled timelines, skipping fetch")
      return
    }

    try {
      const promises: Promise<void>[] = []

      for (const timeline of enabledTimelines) {
        if (timeline.name === "home") {
          promises.push(this.fetchHomeTimeline())
        } else if (timeline.name === "following") {
          promises.push(this.fetchFollowingTimeline())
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
    logger.error(`Fetch error (attempt ${this.retryCount}):`, error)

    if (this.retryCount <= CONFIG.twitter.maxFetchRetries) {
      logger.info(
        `Retrying fetch after cooldown period (${CONFIG.twitter.fetchRetryDelay / 1000}s)`,
      )
      this.lastFetchError = new Date()
      this.isInRetryMode = true
    } else {
      logger.error(
        `Maximum fetch retries (${CONFIG.twitter.maxFetchRetries}) exceeded, will try again on next interval`,
      )
      this.lastFetchError = new Date()
      this.isInRetryMode = false
      this.retryCount = 0
    }
  }

  private async fetchHomeTimeline(): Promise<void> {
    logger.debug("Fetching home timeline...")

    const response = await getTimelineFromTwitter(
      this.MAX_TWEETS_PER_FETCH,
      this.runtime.getPlatformClient() as TwitterClient,
      "home",
      this.homeCursor,
    )

    const parsedResponse = this.parseTimelineResponse(response)

    await this.processTimelineResponse(parsedResponse, "home")

    logger.info(`Fetched ${parsedResponse.tweets.length} tweets from home timeline`)
  }

  private async fetchFollowingTimeline(): Promise<void> {
    logger.debug("Fetching following timeline...")

    const response = await getTimelineFromTwitter(
      this.MAX_TWEETS_PER_FETCH,
      this.runtime.getPlatformClient() as TwitterClient,
      "following",
      this.followingCursor,
    )

    const parsedResponse = this.parseTimelineResponse(response)

    await this.processTimelineResponse(parsedResponse, "following")

    logger.info(`Fetched ${parsedResponse.tweets.length} tweets from following timeline`)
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
        username: result.core?.user_results?.result?.legacy?.screen_name,
        userAvatar: result.core?.user_results?.result?.legacy?.profile_image_url_https,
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
      if (tweet.id) {
        this.seenTweetIds.add(tweet.id)
        await this.storeTweetInMemory(tweet, timelineType)
      }
    }

    // Persist seen tweet IDs
    await this.saveSeenTweetIds()
  }

  private async storeTweetInMemory(
    tweet: Tweet,
    timelineType: "home" | "following",
  ): Promise<void> {
    if (!this.memoryAdapter || !tweet.id) return

    try {
      await this.memoryAdapter.createMemory({
        agentId: this.agentData.id,
        type: "message",
        content: {
          text: tweet.text || "",
          metadata: {
            tweetId: tweet.id,
            authorId: tweet.userId,
            authorUsername: tweet.username,
          },
        },
        context: {
          platform: "twitter",
          id: `twitter_post_chain_timeline_${timelineType}`,
          type: "post_chain",
          metadata: {
            // Hierarchical context information (following memories.md structure)
            contextHierarchy: [
              "twitter", // Platform level
              "post_chain_twitter", // Context type with platform
              `twitter_post_chain_timeline_${timelineType}`, // Specific context ID
            ],
            // Context relationships
            relatedContexts: {
              platformContext: "twitter",
              timelineContext: `timeline_${timelineType}`,
              postChainContext: `post_chain_${timelineType}_twitter`,
            },
            timelineType: timelineType,
            tweetId: tweet.id,
            authorId: tweet.userId,
            authorUsername: tweet.username,
          },
        },
        platformId: "twitter", // Set to agent's platform
        userId: tweet.userId,
        importance: this.calculateTweetImportance(tweet),
        metadata: {
          // Standard metadata fields following memories.md
          platform: "twitter",
          memorySystemVersion: "1.0.0",
          schemaCompliance: "memories.md-v1",
          createdBy: "TwitterFetchClient",
          
          // Temporal metadata
          creationTimestamp: Date.now(),
          creationDate: new Date().toISOString(),
          timeOfDay: new Date().getHours(),
          dayOfWeek: new Date().getDay(),
          
          // Tweet metadata
          tweet: tweet,
          processed: false, // Flag to track if interaction client has processed this
          timelineType: timelineType,
          tweetId: tweet.id,
          authorId: tweet.userId,
          authorUsername: tweet.username,
          engagement: {
            likes: tweet.likes || 0,
            retweets: tweet.retweets || 0,
            replies: tweet.replies || 0,
            views: tweet.views || 0,
          },
          fetchedAt: new Date().toISOString(),
          
          // Context features for clustering (following memories.md specification)
          contextFeatures: {
            platform: "twitter",
            actionType: "message",
            contentType: "timeline_message",
            timelineType: timelineType,
            contentLength: (tweet.text || "").length,
            wordCount: (tweet.text || "").split(" ").length,
            hasHashtags: (tweet.text || "").includes("#"),
            hasMentions: (tweet.text || "").includes("@"),
            hasLinks: (tweet.text || "").includes("http"),
            hasEmojis: /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(tweet.text || ""),
            hasQuestions: (tweet.text || "").includes("?"),
            hasExclamations: (tweet.text || "").includes("!"),
            timeOfDay: new Date().getHours(),
            dayOfWeek: new Date().getDay(),
            isTimelineMessage: true,
            engagementScore: (tweet.likes || 0) + (tweet.retweets || 0) + (tweet.replies || 0),
            sentenceCount: (tweet.text || "").split(/[.!?]+/).filter(s => s.trim().length > 0).length,
            readabilityScore: (tweet.text || "").split(" ").length / Math.max(1, (tweet.text || "").split(/[.!?]+/).filter(s => s.trim().length > 0).length),
          },
        },
      })

      logger.debug(`Stored tweet ${tweet.id} from ${timelineType} timeline in memory`)
    } catch (error) {
      logger.error(`Failed to store tweet ${tweet.id} in memory:`, error)
    }
  }

  private calculateTweetImportance(tweet: Tweet): number {
    let importance = 1.0

    // Boost based on engagement
    const totalEngagement = (tweet.likes || 0) + (tweet.retweets || 0) + (tweet.replies || 0)
    if (totalEngagement > 100) importance += 0.25
    if (totalEngagement > 1000) importance += 0.25
    if (totalEngagement > 10000) importance += 0.25

    // Boost mentions and replies to the agent
    if (tweet.mentions.some((m) => m.username === this.credentials.username)) {
      importance += 1.25
    }

    // Boost recent tweets
    const ageInHours = tweet.timestamp ? (Date.now() - tweet.timestamp) / (1000 * 60 * 60) : 0
    if (ageInHours < 1) importance += 0.3
    else if (ageInHours < 6) importance += 0.2
    else if (ageInHours < 24) importance += 0.1

    return Math.max(0.1, Math.min(5.0, importance))
  }

  private async loadSeenTweetIds(): Promise<void> {
    if (!this.memoryAdapter) return

    try {
      const cacheKey = `seen_tweet_ids_${this.agentData.id}`
      const cachedIds = await this.runtime.getCache<string[]>(cacheKey)

      if (cachedIds && Array.isArray(cachedIds)) {
        this.seenTweetIds = new Set(cachedIds)
        logger.debug(`Loaded ${this.seenTweetIds.size} seen tweet IDs from cache`)
      }
    } catch (error) {
      logger.warn("Failed to load seen tweet IDs from cache:", error)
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
}