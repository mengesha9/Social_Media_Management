import { db, desc, eq, InferSelectModel, sql, tweetDumpTable, twitterUserTable } from "@squib/db"
import logger from "@squib/logger"
import { CursoredData, Rettiwt, Tweet, User } from "rettiwt-api"
import { COOKIE_LIST } from "./cookies"

type DatabaseTweet = InferSelectModel<typeof tweetDumpTable>

interface TwitterScrapingConfig {
  maxTimeout: number
  maxRetries: number
  mainUserTweets: number
  otherUserTweets: number
  keepCursors: boolean
}

export interface ScrapeResult {
  username: string
  twitterName: string
  bio: string | null
  tweets: DatabaseTweet[]
  cursors?: string[]
}

export class TwitterScrapingFetchClient {
  private rettiwt: Rettiwt | null = null
  private currentCookieIndex: number = 0
  private config: TwitterScrapingConfig = {
    maxTimeout: 120000, // 120 seconds
    maxRetries: 3,
    mainUserTweets: 400,
    otherUserTweets: 200,
    keepCursors: false,
  }

  constructor() {}

  async initialize() {
    this.rotateCredentials()
    this.initializeRettiwt()
  }

  private rotateCredentials() {
    this.currentCookieIndex = Math.floor(Math.random() * COOKIE_LIST.length)
  }

  private getOxylabsProxyUrl(): string {
    const username = process.env.OXYLABS_CUSTOMER_USERNAME
    const password = process.env.OXYLABS_PASSWORD

    if (!username || !password) {
      throw new Error(
        "Oxylabs credentials not configured. Set OXYLABS_CUSTOMER_USERNAME and OXYLABS_PASSWORD environment variables.",
      )
    }

    // Use US location for Twitter scraping
    const proxyUrl = `http://${username}-cc-US:${password}@pr.oxylabs.io:7777`
    return proxyUrl
  }

  private initializeRettiwt() {
    try {
      const proxyUrl = this.getOxylabsProxyUrl()
      this.rettiwt = new Rettiwt({
        apiKey: COOKIE_LIST[this.currentCookieIndex],
        proxyUrl: new URL(proxyUrl),
      })
      logger.info("[TwitterScrapingFetchClient] Initialized with Oxylabs proxy")
    } catch (error) {
      logger.error("[TwitterScrapingFetchClient] Failed to initialize Rettiwt:", error)
      throw new Error("Failed to initialize Twitter client")
    }
  }

  async scrapeTwitterAccount(
    username: string,
    maxTweets: number,
    isMainAccount: boolean = false,
    progressCallback?: (progress: number, error?: string) => Promise<void>,
    hasRetried: boolean = false,
  ): Promise<ScrapeResult> {
    if (!this.rettiwt) {
      throw new Error("TwitterScrapingFetchClient not initialized. Call initialize() first.")
    }

    const tweetsToGet = isMainAccount ? this.config.mainUserTweets : this.config.otherUserTweets
    const actualTweetsToGet = Math.min(tweetsToGet, maxTweets)

    // Get user details with retry logic
    const userDetails = await this.getUserDetailsWithRetry(username)
    if (!userDetails) {
      // Call progress callback with error if account not found
      if (progressCallback) {
        await progressCallback(1) // Mark as complete but with error
      }
      throw new Error(`@${username} not found`)
    }

    // save user to db
    await db.insert(twitterUserTable).values({
      twitterId: userDetails.id,
      username: userDetails.userName,
      name: userDetails.fullName,
      profileImageUrl: userDetails.profileImage,
      fullData: userDetails,
    })

    const userId = userDetails.id
    const pinnedTweetId = userDetails.pinnedTweet || null

    // Check existing tweets in database
    const existingTweets = await this.getExistingTweets(userId, actualTweetsToGet)

    // If we have enough recent tweets, use them
    if (existingTweets.length >= actualTweetsToGet) {
      logger.info(
        `[TwitterScrapingFetchClient] Using ${existingTweets.length} existing tweets for @${username}`,
      )

      return {
        username,
        twitterName: userDetails.fullName,
        bio: userDetails.description || null,
        tweets: existingTweets,
        cursors: [],
      }
    }

    // Scrape new tweets
    const { tweets, cursors } = await this.crawlTimeline(userId, pinnedTweetId, actualTweetsToGet, {
      existingTweets,
      username,
      progressCallback,
    })

    // Ensure we have minimum required tweets
    if (tweets.length < 25) {
      if (!hasRetried) {
        logger.info(
          `[TwitterScrapingFetchClient] Not enough posts for @${username} (found ${tweets.length}), retrying...`,
        )
        // Re-initialize with fresh credentials before retry
        this.rotateCredentials()
        this.initializeRettiwt()
        return this.scrapeTwitterAccount(username, maxTweets, isMainAccount, progressCallback, true)
      }
      if (progressCallback) {
        await progressCallback(1) // Mark as complete but with error
      }
      throw new Error(
        `Not enough posts for @${username}. Found ${tweets.length} tweets, minimum required is 25.`,
      )
    }

    return {
      username,
      twitterName: userDetails.fullName,
      bio: userDetails.description || null,
      tweets,
      cursors: this.config.keepCursors ? cursors : undefined,
    }
  }

  private async getUserDetailsWithRetry(username: string): Promise<User | undefined> {
    let retryCount = 0

    while (retryCount < this.config.maxRetries) {
      try {
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error("Request timeout")), this.config.maxTimeout)
        })

        const userDetails = await Promise.race([
          this.rettiwt!.user.details(username),
          timeoutPromise,
        ])

        return userDetails
      } catch (error) {
        retryCount++
        logger.info(
          `[TwitterScrapingFetchClient] Attempt ${retryCount} failed for @${username}:`,
          error instanceof Error ? error.message : error,
        )

        if (retryCount >= this.config.maxRetries) {
          logger.error(
            `[TwitterScrapingFetchClient] Failed to get details for @${username} after ${this.config.maxRetries} retries`,
          )
          return undefined
        }

        // Rotate credentials and retry
        this.rotateCredentials()
        this.initializeRettiwt()
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }

    return undefined
  }

  private async getExistingTweets(userId: string, limit: number): Promise<DatabaseTweet[]> {
    let dbTweets = await db.query.tweetDumpTable.findMany({
      where: eq(tweetDumpTable.authorId, userId),
      orderBy: desc(tweetDumpTable.updatedAt),
      limit,
    })

    // Filter tweets from last 12 months
    const twelveMonthsAgo = new Date(Date.now() - 12 * 30 * 24 * 60 * 60 * 1000)
    return dbTweets.filter((tweet) => new Date(tweet.updatedAt) > twelveMonthsAgo)
  }

  private async crawlTimeline(
    userId: string,
    pinnedTweetId: string | null,
    tweetsToGet: number,
    data: {
      existingTweets: DatabaseTweet[]
      username: string
      progressCallback?: (progress: number) => Promise<void>
    },
  ): Promise<{ tweets: DatabaseTweet[]; cursors: string[] }> {
    const startTime = Date.now()
    let existingTweets = [...data.existingTweets]
    let tweets: Tweet[] = []
    let reScrapedTweets: Tweet[] = []
    let cursors: string[] = []
    let tweetsLeftToGet = tweetsToGet - existingTweets.length
    let consecutiveFailures = 0
    let iterationCount = 0

    logger.info(
      `[TwitterScrapingFetchClient] Starting scrape for user [${userId}], getting [${tweetsToGet}] tweets${
        existingTweets.length > 0 ? `, with [${existingTweets.length}] existing tweets` : ""
      }`,
    )

    while (tweetsLeftToGet > 0) {
      iterationCount++
      await new Promise((resolve) => setTimeout(resolve, 750))

      try {
        const timeline = await this.fetchTimelineWithTimeout(
          userId,
          cursors.length > 0 ? cursors[cursors.length - 1] : undefined,
        )

        // Reset failure counter on success
        if (consecutiveFailures > 0) {
          logger.info(
            `[TwitterScrapingFetchClient] Request succeeded after ${consecutiveFailures} previous failures`,
          )
          consecutiveFailures = 0
        }

        // Log raw tweet count before filtering
        logger.info(
          `[TwitterScrapingFetchClient] Fetched ${timeline.list.length} raw tweets for [${userId}] (iteration ${iterationCount})`,
        )

        if (timeline.list.length === 0 || timeline.list.length === 1) {
          logger.info(`[TwitterScrapingFetchClient] No tweets left for [${userId}], ending scrape`)
          break // End of timeline
        }

        // Filter timeline
        let filteredTimeline = this.filterTweets(timeline.list, pinnedTweetId)
        logger.info(
          `[TwitterScrapingFetchClient] After filtering: ${filteredTimeline.length} tweets (filtered out ${timeline.list.length - filteredTimeline.length})`,
        )

        // Handle re-scraped tweets
        if (existingTweets.length > 0) {
          filteredTimeline.forEach((tweet) => {
            const existingIndex = existingTweets.findIndex((t) => t.id === tweet.id)
            if (existingIndex !== -1) {
              tweetsLeftToGet++
              reScrapedTweets.push(tweet)
              existingTweets.splice(existingIndex, 1)
            }
          })
        }

        tweetsLeftToGet -= filteredTimeline.length
        tweets.push(...filteredTimeline)
        cursors.push(timeline.next)

        // Rotate credentials periodically
        this.rotateCredentials()
        this.initializeRettiwt()

        // Progress callback every 3 iterations
        if (iterationCount % 3 === 0 && data.progressCallback) {
          const progress = Math.min((tweetsToGet - tweetsLeftToGet) / tweetsToGet, 1)
          await data.progressCallback(progress)
          logger.info(
            `[TwitterScrapingFetchClient] Progress: ${(progress * 100).toFixed(0)}% - [${tweetsLeftToGet}] more tweets needed for user [${userId}]`,
          )
        }
      } catch (error) {
        consecutiveFailures++

        if (consecutiveFailures >= this.config.maxRetries) {
          logger.error(
            `[TwitterScrapingFetchClient] Maximum consecutive failures reached for user [${userId}]`,
          )
          break
        }

        logger.info(
          `[TwitterScrapingFetchClient] Error ${consecutiveFailures}/${this.config.maxRetries} for user [${userId}]:`,
          error instanceof Error ? error.message.slice(0, 100) + "..." : "Unknown error",
        )

        // Rotate and retry
        this.rotateCredentials()
        this.initializeRettiwt()
      }
    }

    // Format and save tweets
    const allTweets = [...tweets, ...reScrapedTweets]
    const uniqueTweets = this.deduplicateTweets(allTweets)
    const dbTweetsToAddOrUpdate = this.formatTweetsForDB(uniqueTweets)

    logger.info(
      `[TwitterScrapingFetchClient] Saving [${dbTweetsToAddOrUpdate.length}] tweets to db for user [${userId}]${
        reScrapedTweets.length > 0 ? `, updating [${reScrapedTweets.length}] tweets` : ""
      }`,
    )

    if (dbTweetsToAddOrUpdate.length > 0) {
      // Save to database
      await this.saveTweetsToDatabase(dbTweetsToAddOrUpdate)
    }

    const endTime = Date.now()
    const duration = (endTime - startTime) / 1000
    logger.info(
      `[TwitterScrapingFetchClient] Scraped [${tweets.length}] tweets for user [${userId}] in [${duration.toFixed(2)}s]`,
    )

    return {
      tweets: [...dbTweetsToAddOrUpdate, ...existingTweets],
      cursors,
    }
  }

  private async fetchTimelineWithTimeout(
    userId: string,
    cursor?: string,
  ): Promise<CursoredData<Tweet>> {
    return Promise.race([
      this.rettiwt!.user.timeline(userId, 20, cursor),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Request timeout")), this.config.maxTimeout),
      ),
    ])
  }

  private filterTweets(tweets: Tweet[], pinnedTweetId: string | null): Tweet[] {
    return tweets
      .filter((tweet) => tweet.id !== pinnedTweetId)
      .filter((tweet) => !tweet.quoted)
      .filter((tweet) => !tweet.retweetedTweet)
      .filter((tweet) => !tweet.replyTo)
      .map((tweet) => ({
        ...tweet,
        fullText: tweet.fullText.replace(/https:\/\/t\.co\/[^\s\n]*/g, ""),
      }))
      .filter((tweet) => tweet.fullText.trim().length > 6) as Tweet[]
  }

  private deduplicateTweets(tweets: Tweet[]): Tweet[] {
    return tweets.filter((tweet, index, self) => index === self.findIndex((t) => t.id === tweet.id))
  }

  private formatTweetsForDB(tweets: Tweet[]): DatabaseTweet[] {
    const formattedTweets: DatabaseTweet[] = []
    const processedTweetIds = new Set<string>()

    for (const tweet of tweets) {
      if (!processedTweetIds.has(tweet.id)) {
        processedTweetIds.add(tweet.id)
        formattedTweets.push({
          id: tweet.id,
          postedAt: new Date(tweet.createdAt),
          updatedAt: new Date(),
          media: tweet.media || null,

          bookmarkCount: tweet.bookmarkCount,
          likeCount: tweet.likeCount,
          quoteCount: tweet.quoteCount,
          replyCount: tweet.replyCount,
          retweetCount: tweet.retweetCount,
          viewCount: tweet.viewCount,

          quotedTweetId: tweet.quoted ? tweet.quoted.id : null,

          authorId: tweet.tweetBy.id,
          url: tweet.url,

          fullText: tweet.fullText,
        })
      }
    }

    return formattedTweets
  }

  private async saveTweetsToDatabase(tweets: DatabaseTweet[]): Promise<void> {
    try {
      await db
        .insert(tweetDumpTable)
        .values(tweets)
        .onConflictDoUpdate({
          target: [tweetDumpTable.id, tweetDumpTable.authorId],
          set: {
            updatedAt: new Date(),
            bookmarkCount: sql`excluded.bookmark_count`,
            likeCount: sql`excluded.like_count`,
            quoteCount: sql`excluded.quote_count`,
            replyCount: sql`excluded.reply_count`,
            retweetCount: sql`excluded.retweet_count`,
            viewCount: sql`excluded.view_count`,
          },
        })
    } catch (error) {
      logger.error("[TwitterScrapingFetchClient] Error saving tweets to database:", error)
      throw error
    }
  }
}
