import {
  agentsTable,
  and,
  db,
  desc,
  eq,
  gte,
  hotRefreshTrackingTable,
  inArray,
  lt,
  PooledTweet,
  RateLimitInfo,
  timelinePoolTable,
} from "@squib/db"
import logger from "@squib/logger"
import { v4 as uuidv4 } from "uuid"

export class TimelinePoolManager {
  private static instance: TimelinePoolManager
  private instanceId: string
  private startupTime: Date

  private constructor() {
    this.instanceId = uuidv4()
    this.startupTime = new Date()
  }

  public static getInstance(): TimelinePoolManager {
    if (!TimelinePoolManager.instance) {
      TimelinePoolManager.instance = new TimelinePoolManager()
    }
    return TimelinePoolManager.instance
  }

  /**
   * Initialize the timeline pool manager and detect hot refresh
   */
  async initialize(): Promise<void> {
    try {
      // Check if this is a hot refresh by looking at recent startups
      const recentStartups = await db
        .select()
        .from(hotRefreshTrackingTable)
        .where(gte(hotRefreshTrackingTable.startupTime, new Date(Date.now() - 2 * 60 * 1000))) // Last 2 minutes
        .orderBy(desc(hotRefreshTrackingTable.startupTime))
        .limit(5)

      const isHotRefresh = recentStartups.length > 0
      const consecutiveStarts = recentStartups.length

      // Create tracking record for this startup
      await db.insert(hotRefreshTrackingTable).values({
        instanceId: this.instanceId,
        startupTime: this.startupTime,
        isHotRefresh,
        consecutiveStarts,
        timelineFetchCooldownUntil: isHotRefresh
          ? new Date(Date.now() + 5 * 60 * 1000) // 5 minute cooldown for hot refresh
          : null,
      })

      if (isHotRefresh) {
        logger.info(
          `🔥 Hot refresh detected! Consecutive starts: ${consecutiveStarts}. Timeline fetch cooldown active for 5 minutes.`,
        )
      } else {
        logger.info(`✅ Clean startup detected. Timeline fetching allowed.`)
      }

      // Clean up old tracking records (older than 1 hour)
      await db
        .delete(hotRefreshTrackingTable)
        .where(lt(hotRefreshTrackingTable.startupTime, new Date(Date.now() - 60 * 60 * 1000)))
    } catch (error) {
      logger.error("Failed to initialize TimelinePoolManager:", error)
      throw error
    }
  }

  /**
   * Check if timeline fetching is allowed (not in cooldown from hot refresh)
   */
  async isTimelineFetchAllowed(): Promise<boolean> {
    try {
      const tracking = await db
        .select()
        .from(hotRefreshTrackingTable)
        .where(eq(hotRefreshTrackingTable.instanceId, this.instanceId))
        .limit(1)

      if (!tracking.length) {
        return true // Default to allowed if no tracking record
      }

      const record = tracking[0]

      // Check if we're still in cooldown
      if (record.timelineFetchCooldownUntil && record.timelineFetchCooldownUntil > new Date()) {
        const remainingSeconds = Math.ceil(
          (record.timelineFetchCooldownUntil.getTime() - Date.now()) / 1000,
        )
        logger.info(`⏳ Timeline fetch still in cooldown for ${remainingSeconds} seconds`)
        return false
      }

      return true
    } catch (error) {
      logger.error("Failed to check timeline fetch allowance:", error)
      return true // Default to allowed on error
    }
  }

  /**
   * Store fetched timeline data in the pool for sharing
   */
  async storeTimelineData(
    sourceAgentId: string,
    sourceUsername: string,
    timelineType: "home" | "following",
    tweets: PooledTweet[],
    rateLimitInfo?: RateLimitInfo,
  ): Promise<string> {
    try {
      // Set expiry to 2 hours from now to align with fetch interval
      const expiresAt = new Date(Date.now() + 120 * 60 * 1000)

      const [result] = await db
        .insert(timelinePoolTable)
        .values({
          sourceAgentId,
          fetchedByUsername: sourceUsername,
          timelineType,
          tweetData: tweets,
          tweetCount: tweets.length,
          apiCallsUsed: 1,
          rateLimit: rateLimitInfo,
          expiresAt,
        })
        .returning({ id: timelinePoolTable.id })

      logger.info(`📦 Stored ${tweets.length} tweets in timeline pool from @${sourceUsername}`, {
        poolId: result.id,
        timelineType,
        expiresAt: expiresAt.toISOString(),
      })

      // Update our tracking record
      await db
        .update(hotRefreshTrackingTable)
        .set({
          lastTimelineFetch: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(hotRefreshTrackingTable.instanceId, this.instanceId))

      return result.id
    } catch (error) {
      logger.error("Failed to store timeline data in pool:", error)
      throw error
    }
  }

  /**
   * Get fresh timeline data from the pool (if available)
   */
  async getPooledTimelineData(
    timelineType: "home" | "following",
    maxAgeMinutes: number = 10,
  ): Promise<{ tweets: PooledTweet[]; sourceUsername: string; poolId: string } | null> {
    try {
      const minFetchTime = new Date(Date.now() - maxAgeMinutes * 60 * 1000)

      // Find the most recent non-stale timeline data for this type
      const pooledData = await db
        .select()
        .from(timelinePoolTable)
        .where(
          and(
            eq(timelinePoolTable.timelineType, timelineType),
            eq(timelinePoolTable.isStale, false),
            gte(timelinePoolTable.fetchedAt, minFetchTime),
            // Only get non-expired data
            gte(timelinePoolTable.expiresAt, new Date()),
          ),
        )
        .orderBy(desc(timelinePoolTable.fetchedAt))
        .limit(1)

      if (!pooledData.length) {
        logger.debug(
          `No fresh pooled data found for ${timelineType} timeline (max age: ${maxAgeMinutes}m)`,
        )
        return null
      }

      const data = pooledData[0]

      // Update share count and tracking
      await db
        .update(timelinePoolTable)
        .set({
          shareCount: data.shareCount + 1,
          updatedAt: new Date(),
        })
        .where(eq(timelinePoolTable.id, data.id))

      logger.info(`🔄 Using pooled timeline data from @${data.fetchedByUsername}`, {
        poolId: data.id,
        timelineType,
        tweetCount: data.tweetCount,
        ageMinutes: Math.round((Date.now() - data.fetchedAt.getTime()) / (1000 * 60)),
        shareCount: data.shareCount + 1,
      })

      return {
        tweets: data.tweetData as PooledTweet[],
        sourceUsername: data.fetchedByUsername,
        poolId: data.id,
      }
    } catch (error) {
      logger.error("Failed to get pooled timeline data:", error)
      return null
    }
  }

  /**
   * Check if any agent belonging to a platform user has fetched timeline data recently
   * Used to enforce per-platform-user rate limits (10 posts every 2 hours across all user's agents)
   */
  async hasPlatformUserFetchedRecently(
    userId: string,
    withinMinutes: number = 120,
  ): Promise<boolean> {
    try {
      const minFetchTime = new Date(Date.now() - withinMinutes * 60 * 1000)

      // Get all agent IDs for this platform user
      const userAgents = await db
        .select({ id: agentsTable.id })
        .from(agentsTable)
        .where(eq(agentsTable.userId, userId))

      if (userAgents.length === 0) {
        return false
      }

      const agentIds = userAgents.map((a) => a.id)

      // Check if any of these agents have fetched recently
      const recentFetch = await db
        .select()
        .from(timelinePoolTable)
        .where(
          and(
            inArray(timelinePoolTable.sourceAgentId, agentIds),
            gte(timelinePoolTable.fetchedAt, minFetchTime),
          ),
        )
        .limit(1)

      return recentFetch.length > 0
    } catch (error) {
      logger.error("Failed to check if platform user fetched recently:", error)
      return false
    }
  }

  /**
   * Mark an agent as having used pooled data (for tracking purposes)
   */
  async trackPoolUsage(poolId: string, usingAgentId: string): Promise<void> {
    try {
      const poolData = await db
        .select()
        .from(timelinePoolTable)
        .where(eq(timelinePoolTable.id, poolId))
        .limit(1)

      if (poolData.length > 0) {
        const currentShared = poolData[0].sharedWithAgents || []
        if (!currentShared.includes(usingAgentId)) {
          await db
            .update(timelinePoolTable)
            .set({
              sharedWithAgents: [...currentShared, usingAgentId],
              updatedAt: new Date(),
            })
            .where(eq(timelinePoolTable.id, poolId))
        }
      }
    } catch (error) {
      logger.error("Failed to track pool usage:", error)
      // Don't throw - this is just for tracking
    }
  }

  /**
   * Clean up expired and old timeline data
   */
  async cleanupExpiredData(): Promise<void> {
    try {
      const now = new Date()

      // Delete expired data
      const expiredResult = await db
        .delete(timelinePoolTable)
        .where(and(lt(timelinePoolTable.expiresAt, now), eq(timelinePoolTable.isStale, false)))
        .returning({ count: timelinePoolTable.id })

      // Mark very old data as stale (older than 1 hour)
      const staleResult = await db
        .update(timelinePoolTable)
        .set({ isStale: true })
        .where(
          and(
            lt(timelinePoolTable.fetchedAt, new Date(Date.now() - 60 * 60 * 1000)),
            eq(timelinePoolTable.isStale, false),
          ),
        )
        .returning({ count: timelinePoolTable.id })

      if (expiredResult.length > 0 || staleResult.length > 0) {
        logger.info(
          `🧹 Timeline pool cleanup: removed ${expiredResult.length} expired, marked ${staleResult.length} as stale`,
        )
      }
    } catch (error) {
      logger.error("Failed to cleanup timeline pool:", error)
    }
  }

  /**
   * Get stats about the timeline pool
   */
  async getPoolStats(): Promise<{
    totalEntries: number
    activeEntries: number
    staleEntries: number
    totalTweets: number
    totalApiCalls: number
    avgShareCount: number
  }> {
    try {
      const allData = await db.select().from(timelinePoolTable)

      const totalEntries = allData.length
      const activeEntries = allData.filter(
        (entry) => !entry.isStale && entry.expiresAt && entry.expiresAt > new Date(),
      ).length
      const staleEntries = allData.filter((entry) => entry.isStale).length
      const totalTweets = allData.reduce((sum, entry) => sum + entry.tweetCount, 0)
      const totalApiCalls = allData.reduce((sum, entry) => sum + entry.apiCallsUsed, 0)
      const avgShareCount =
        totalEntries > 0
          ? allData.reduce((sum, entry) => sum + entry.shareCount, 0) / totalEntries
          : 0

      return {
        totalEntries,
        activeEntries,
        staleEntries,
        totalTweets,
        totalApiCalls,
        avgShareCount: Math.round(avgShareCount * 100) / 100,
      }
    } catch (error) {
      logger.error("Failed to get pool stats:", error)
      return {
        totalEntries: 0,
        activeEntries: 0,
        staleEntries: 0,
        totalTweets: 0,
        totalApiCalls: 0,
        avgShareCount: 0,
      }
    }
  }
}
