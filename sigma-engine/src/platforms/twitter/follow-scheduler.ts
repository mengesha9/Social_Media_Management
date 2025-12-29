/**
 * Twitter Follow Scheduler
 *
 * Manages automated follow/unfollow cycles for Twitter agents.
 * Implements rate limiting, safety controls, and database tracking.
 */

import {
  and,
  db,
  desc,
  eq,
  followActivityTable,
  followCandidatesTable,
  followSettingsTable,
  gte,
  inArray,
  lt,
  memoriesTable,
  sql,
  type FollowActivity,
  type FollowCandidate,
  type FollowSettings,
} from "@squib/db"
import logger from "@squib/logger"
import { TwitterOAuthClient, TwitterRateLimitError } from "@squib/twitter-oauth"
import { FullTwitterAgent } from "../../types/agent"
import { TwitterFollowDiscoveryService } from "./follow-discovery"

interface FollowSchedulerStats {
  followsToday: number
  unfollowsToday: number
  totalFollowing: number
  candidatesAvailable: number
}

export class TwitterFollowScheduler {
  private agentData: FullTwitterAgent
  private oauthClient: TwitterOAuthClient
  private agentId: string
  private isRunning: boolean = false
  private discoveryService: TwitterFollowDiscoveryService
  private cachedFollowerIds: { data: Set<string>; fetchedAt: number } | null = null

  // Processing intervals
  private followInterval: NodeJS.Timeout | null = null
  private unfollowInterval: NodeJS.Timeout | null = null
  private static readonly RECENT_ENGAGEMENT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000 // 3 days
  private static readonly RECENT_ENGAGEMENT_ACTIONS = ["reply", "quote", "like", "retweet"]

  private discoveryInterval: NodeJS.Timeout | null = null

  // Rate limiting state
  private lastFollowTime: Date | null = null
  private lastUnfollowTime: Date | null = null
  private lastDiscoveryTime: Date | null = null
  private autoResumeTimeout: NodeJS.Timeout | null = null
  private static readonly RATE_LIMIT_COOLDOWN_MS = 15 * 60 * 1000 // 15 minutes
  private static readonly RATE_LIMIT_RESUME_BUFFER_MS = 5 * 1000 // 5-second safety buffer
  private static readonly BACKOFF_BASE_MS = 15 * 1000 // 15 seconds
  private static readonly BACKOFF_MAX_MS = 15 * 60 * 1000 // 15 minutes
  private followErrorStreak: number = 0
  private unfollowErrorStreak: number = 0

  constructor(agentData: FullTwitterAgent, oauthClient: TwitterOAuthClient) {
    this.agentData = agentData
    this.oauthClient = oauthClient
    this.agentId = agentData.id
    this.discoveryService = new TwitterFollowDiscoveryService(agentData, oauthClient)
  }

  /**
   * Initialize and start the follow scheduler
   */
  async initialize(): Promise<void> {
    logger.info(`[FollowScheduler] Initializing for agent ${this.agentId}`)

    // Ensure settings exist
    await this.ensureSettingsExist()

    logger.info(`[FollowScheduler] Initialized successfully`)
  }

  /**
   * Start the follow/unfollow scheduler
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn(`[FollowScheduler] Already running for agent ${this.agentId}`)
      return
    }

    if (this.autoResumeTimeout) {
      clearTimeout(this.autoResumeTimeout)
      this.autoResumeTimeout = null
    }

    const settings = await this.getSettings()
    if (!settings || !settings.enabled) {
      logger.info(`[FollowScheduler] Follow feature disabled for agent ${this.agentId}`)
      return
    }

    if (settings.isPaused) {
      logger.warn(
        `[FollowScheduler] Follow feature is paused for agent ${this.agentId}: ${settings.pausedReason}`,
      )
      // If paused due to rate limit, schedule an automatic resume after cooldown
      const isRateLimitPause = (settings.pausedReason || "").toLowerCase().includes("rate limit")
      if (isRateLimitPause) {
        // Compute remaining cooldown based on pausedAt, if available
        const pausedAtMs = settings.pausedAt ? new Date(settings.pausedAt).getTime() : Date.now()
        const elapsed = Date.now() - pausedAtMs
        const remaining = Math.max(
          TwitterFollowScheduler.RATE_LIMIT_RESUME_BUFFER_MS,
          TwitterFollowScheduler.RATE_LIMIT_COOLDOWN_MS - elapsed,
        )
        this.scheduleAutoResume(remaining)
      }
      return
    }

    // Reset error streaks on (re)start
    this.followErrorStreak = 0
    this.unfollowErrorStreak = 0

    this.isRunning = true
    logger.info(`[FollowScheduler] Starting for agent ${this.agentId}`)

    // Run initial processing with sensible staggering
    setTimeout(() => this.runDiscovery(), 60 * 1000) // kick off discovery after 1 minute
    setTimeout(() => this.processFollowQueue(), 90 * 1000) // first follow pass after 1.5 minutes
    setTimeout(() => this.processUnfollowQueue(), 2 * 60 * 1000) // first unfollow pass after 2 minutes

    // Set up production intervals
    this.followInterval = setInterval(
      () => this.processFollowQueue(),
      5 * 60 * 1000, // every 5 minutes
    )

    this.unfollowInterval = setInterval(
      () => this.processUnfollowQueue(),
      10 * 60 * 1000, // every 10 minutes
    )

    this.discoveryInterval = setInterval(
      () => this.runDiscovery(),
      24 * 60 * 60 * 1000, // every 24 hours
    )

    logger.info(`[FollowScheduler] Started successfully`)
  }

  /**
   * Stop the follow/unfollow scheduler
   */
  async stop(cancelAutoResume: boolean = true): Promise<void> {
    this.isRunning = false

    if (this.followInterval) {
      clearInterval(this.followInterval)
      this.followInterval = null
    }

    if (this.unfollowInterval) {
      clearInterval(this.unfollowInterval)
      this.unfollowInterval = null
    }

    if (this.discoveryInterval) {
      clearInterval(this.discoveryInterval)
      this.discoveryInterval = null
    }

    if (cancelAutoResume && this.autoResumeTimeout) {
      clearTimeout(this.autoResumeTimeout)
      this.autoResumeTimeout = null
    }

    logger.info(`[FollowScheduler] Stopped for agent ${this.agentId}`)
  }

  /**
   * Process the follow queue - follow pending candidates
   */
  async processFollowQueue(): Promise<void> {
    if (!this.isRunning) return

    try {
      logger.info(`[FollowScheduler] ========== FOLLOW QUEUE PROCESSING START ==========`)
      logger.info(`[FollowScheduler] Processing follow queue for agent ${this.agentId}`)

      const settings = await this.getSettings()
      if (!settings || !settings.enabled || settings.isPaused) {
        logger.info(
          `[FollowScheduler] Follow queue skipped - settings.enabled=${settings?.enabled}, settings.isPaused=${settings?.isPaused}`,
        )
        return
      }

      logger.info(`[FollowScheduler] Follow Settings:`, {
        dailyFollowLimit: settings.dailyFollowLimit,
        minRelevanceScore: settings.minRelevanceScore,
        minDelaySeconds: settings.minDelaySeconds,
        maxDelaySeconds: settings.maxDelaySeconds,
      })

      // Check if we've hit daily limit
      const stats = await this.getStats()
      logger.info(`[FollowScheduler] Daily Stats:`, {
        followsToday: stats.followsToday,
        dailyFollowLimit: settings.dailyFollowLimit,
        unfollowsToday: stats.unfollowsToday,
        totalFollowing: stats.totalFollowing,
        candidatesAvailable: stats.candidatesAvailable,
      })

      if (stats.followsToday >= settings.dailyFollowLimit) {
        logger.info(
          `[FollowScheduler] Daily follow limit reached: ${stats.followsToday}/${settings.dailyFollowLimit}`,
        )
        return
      }

      // Get top candidates to follow
      const remainingToday = settings.dailyFollowLimit - stats.followsToday
      const batchSize = Math.min(remainingToday, 10)

      logger.info(
        `[FollowScheduler] Fetching top candidates: batchSize=${batchSize}, minRelevanceScore=${settings.minRelevanceScore}`,
      )

      const candidates = await this.getTopCandidates(batchSize, settings.minRelevanceScore)

      if (candidates.length === 0) {
        logger.info(
          `[FollowScheduler] No candidates available to follow (need score >= ${settings.minRelevanceScore} and not expired)`,
        )
        return
      }

      logger.info(
        `[FollowScheduler] Found ${candidates.length} candidates to follow (${remainingToday} remaining today)`,
      )

      // Log each candidate to be followed
      for (const candidate of candidates) {
        logger.info(`[FollowScheduler] → Will follow @${candidate.targetUsername}`, {
          targetUserId: candidate.targetUserId,
          totalScore: candidate.totalScore,
          discoveryMethod: candidate.discoveryMethod,
          discoveredFrom: candidate.discoveredFrom,
        })
      }

      // Process each candidate
      for (const candidate of candidates) {
        // Check if scheduler was paused (e.g., due to rate limit)
        if (!this.isRunning) {
          logger.info(`[FollowScheduler] Scheduler paused, stopping follow queue processing`)
          break
        }

        try {
          await this.followCandidate(candidate, settings)

          // Reset backoff on success
          if (this.followErrorStreak !== 0) {
            this.followErrorStreak = 0
          }

          // Random delay between follows (30-120 seconds)
          const delay = this.getRandomDelay(settings.minDelaySeconds, settings.maxDelaySeconds)
          logger.info(`[FollowScheduler] Waiting ${delay}s before next follow...`)
          await this.sleep(delay * 1000)
        } catch (error) {
          logger.error(
            `[FollowScheduler] Error following candidate ${candidate.targetUsername}:`,
            error,
          )

          // Check if scheduler was paused during error handling (e.g., rate limit)
          if (!this.isRunning) {
            logger.info(
              `[FollowScheduler] Scheduler paused during error handling, stopping follow queue processing`,
            )
            break
          }

          // Check if we should pause on errors
          if (settings.pauseOnErrors) {
            const errorCount = await this.getRecentErrorCount()
            if (errorCount >= settings.errorThreshold) {
              await this.pauseScheduler(`Too many errors: ${errorCount} in last hour`)
              break
            }
          }

          // Increment backoff streak and wait before next attempt
          this.followErrorStreak++
          const backoffMs = this.getBackoffDelayMs(this.followErrorStreak)
          logger.info(
            `[FollowScheduler] Applying follow backoff: ${Math.round(backoffMs / 1000)}s (streak=${this.followErrorStreak})`,
          )
          await this.sleep(backoffMs)
        }
      }

      logger.info(`[FollowScheduler] ========== FOLLOW QUEUE PROCESSING COMPLETE ==========`)
    } catch (error) {
      logger.error(`[FollowScheduler] ========== FOLLOW QUEUE ERROR ==========`)
      logger.error(`[FollowScheduler] Error processing follow queue:`, error)
    }
  }

  /**
   * Process the unfollow queue - unfollow users past grace period
   */
  async processUnfollowQueue(): Promise<void> {
    if (!this.isRunning) return

    try {
      logger.info(`[FollowScheduler] ========== UNFOLLOW QUEUE PROCESSING START ==========`)
      logger.info(`[FollowScheduler] Processing unfollow queue for agent ${this.agentId}`)

      const settings = await this.getSettings()
      if (!settings || !settings.enabled || settings.isPaused) {
        logger.info(
          `[FollowScheduler] Unfollow queue skipped - settings.enabled=${settings?.enabled}, settings.isPaused=${settings?.isPaused}`,
        )
        return
      }

      logger.info(`[FollowScheduler] Unfollow Settings:`, {
        gracePeriodDays: settings.gracePeriodDays,
        dailyUnfollowLimit: settings.dailyUnfollowLimit,
        unfollowPolicy: settings.unfollowPolicy,
        minDelaySeconds: settings.minDelaySeconds,
        maxDelaySeconds: settings.maxDelaySeconds,
      })

      // Check if we've hit daily limit
      const stats = await this.getStats()
      logger.info(`[FollowScheduler] Daily Stats:`, {
        unfollowsToday: stats.unfollowsToday,
        dailyUnfollowLimit: settings.dailyUnfollowLimit,
        followsToday: stats.followsToday,
        totalFollowing: stats.totalFollowing,
        candidatesAvailable: stats.candidatesAvailable,
      })

      if (stats.unfollowsToday >= settings.dailyUnfollowLimit) {
        logger.info(
          `[FollowScheduler] Daily unfollow limit reached: ${stats.unfollowsToday}/${settings.dailyUnfollowLimit}`,
        )
        return
      }

      // Get users ready to unfollow
      const remainingToday = settings.dailyUnfollowLimit - stats.unfollowsToday
      const batchSize = Math.min(remainingToday, 5) // TESTING: Process 5 at a time (PRODUCTION: 10)

      logger.info(
        `[FollowScheduler] Fetching users ready to unfollow: batchSize=${batchSize}, gracePeriodDays=${settings.gracePeriodDays}`,
      )

      const usersToUnfollow = await this.getUsersReadyToUnfollow(
        batchSize,
        settings.gracePeriodDays,
      )

      if (usersToUnfollow.length === 0) {
        logger.info(
          `[FollowScheduler] No users ready to unfollow (all still in grace period or none followed)`,
        )
        return
      }

      logger.info(
        `[FollowScheduler] Found ${usersToUnfollow.length} users to unfollow (${remainingToday} remaining today)`,
      )

      // Log each user to be unfollowed with detailed info
      for (const user of usersToUnfollow) {
        const followedAt = user.followedAt
        const now = new Date()
        const hoursAgo = followedAt
          ? Math.floor((now.getTime() - followedAt.getTime()) / (1000 * 60 * 60))
          : null
        logger.info(`[FollowScheduler] → Will unfollow @${user.targetUsername}`, {
          targetUserId: user.targetUserId,
          followedAt: followedAt?.toISOString(),
          hoursAgoFollowed: hoursAgo,
          daysAgoFollowed: hoursAgo ? (hoursAgo / 24).toFixed(2) : null,
          didFollowBack: user.didFollowBack,
          isWhitelisted: user.isWhitelisted,
        })
      }

      // Process each user
      for (const followRecord of usersToUnfollow) {
        // Check if scheduler was paused (e.g., due to rate limit)
        if (!this.isRunning) {
          logger.info(`[FollowScheduler] Scheduler paused, stopping unfollow queue processing`)
          break
        }

        try {
          await this.unfollowUser(followRecord, settings)

          // Reset backoff on success
          if (this.unfollowErrorStreak !== 0) {
            this.unfollowErrorStreak = 0
          }

          // Random delay between unfollows (30-120 seconds)
          const delay = this.getRandomDelay(settings.minDelaySeconds, settings.maxDelaySeconds)
          logger.info(`[FollowScheduler] Waiting ${delay}s before next unfollow...`)
          await this.sleep(delay * 1000)
        } catch (error) {
          logger.error(
            `[FollowScheduler] Error unfollowing user ${followRecord.targetUsername}:`,
            error,
          )

          // Check if scheduler was paused during error handling (e.g., rate limit)
          if (!this.isRunning) {
            logger.info(
              `[FollowScheduler] Scheduler paused during error handling, stopping unfollow queue processing`,
            )
            break
          }

          // Check if we should pause on errors
          if (settings.pauseOnErrors) {
            const errorCount = await this.getRecentErrorCount()
            if (errorCount >= settings.errorThreshold) {
              await this.pauseScheduler(`Too many errors: ${errorCount} in last hour`)
              break
            }
          }

          // Increment backoff streak and wait before next attempt
          this.unfollowErrorStreak++
          const backoffMs = this.getBackoffDelayMs(this.unfollowErrorStreak)
          logger.info(
            `[FollowScheduler] Applying unfollow backoff: ${Math.round(backoffMs / 1000)}s (streak=${this.unfollowErrorStreak})`,
          )
          await this.sleep(backoffMs)
        }
      }

      logger.info(`[FollowScheduler] ========== UNFOLLOW QUEUE PROCESSING COMPLETE ==========`)
    } catch (error) {
      logger.error(`[FollowScheduler] ========== UNFOLLOW QUEUE ERROR ==========`)
      logger.error(`[FollowScheduler] Error processing unfollow queue:`, error)
    }
  }

  /**
   * Run discovery process to find new candidates
   */
  async runDiscovery(): Promise<void> {
    if (!this.isRunning) return

    try {
      logger.info(`[FollowScheduler] Running discovery for agent ${this.agentId}`)

      const settings = await this.getSettings()
      if (!settings || !settings.enabled || settings.isPaused) {
        logger.info(`[FollowScheduler] Discovery skipped - feature disabled or paused`)
        return
      }

      // Check if we need to run discovery
      const stats = await this.getStats()

      const minCandidates = 50
      if (stats.candidatesAvailable >= minCandidates) {
        logger.info(
          `[FollowScheduler] Discovery skipped - sufficient candidates available (${stats.candidatesAvailable}/${minCandidates})`,
        )
        return
      }

      // Run discovery
      const result = await this.discoveryService.runDiscovery(settings)

      logger.info(
        `[FollowScheduler] Discovery complete: ${result.discovered} discovered, ${result.scored} scored, ${result.stored} stored`,
      )

      // Clean up expired candidates
      await this.discoveryService.cleanupExpiredCandidates()

      this.lastDiscoveryTime = new Date()
    } catch (error) {
      logger.error(`[FollowScheduler] Error during discovery:`, error)

      // Don't pause scheduler on discovery errors, just log them
    }
  }

  /**
   * Follow a candidate user
   */
  private async followCandidate(
    candidate: FollowCandidate,
    settings: FollowSettings,
  ): Promise<void> {
    // Validate candidate data
    if (!candidate.targetUserId || !candidate.targetUsername) {
      logger.error(`[FollowScheduler] Invalid candidate data - missing userId or username`, {
        candidateId: candidate.id,
        targetUserId: candidate.targetUserId,
        targetUsername: candidate.targetUsername,
      })
      return
    }

    // Validate that targetUserId is numeric (Twitter user IDs are always numeric)
    if (!/^\d+$/.test(candidate.targetUserId)) {
      logger.error(`[FollowScheduler] Invalid targetUserId format (must be numeric)`, {
        candidateId: candidate.id,
        targetUserId: candidate.targetUserId,
        targetUsername: candidate.targetUsername,
      })
      // Mark candidate as skipped
      await db
        .update(followCandidatesTable)
        .set({ status: "skipped", updatedAt: new Date() })
        .where(eq(followCandidatesTable.id, candidate.id))
      return
    }

    // Check if we're trying to follow ourselves
    const oauthUserId =
      "oauthData" in this.agentData.credentials.data
        ? this.agentData.credentials.data.oauthData?.userId
        : undefined

    if (candidate.targetUserId === oauthUserId) {
      logger.warn(`[FollowScheduler] Attempted to follow self, skipping`, {
        targetUserId: candidate.targetUserId,
      })
      await db
        .update(followCandidatesTable)
        .set({ status: "skipped", updatedAt: new Date() })
        .where(eq(followCandidatesTable.id, candidate.id))
      return
    }

    // Check total following count against max limit
    if (settings.maxTotalFollowing) {
      const stats = await this.getStats()
      if (stats.totalFollowing >= settings.maxTotalFollowing) {
        logger.warn(
          `[FollowScheduler] Max total following limit reached: ${stats.totalFollowing}/${settings.maxTotalFollowing}`,
        )
        return
      }
    }

    logger.info(
      `[FollowScheduler] 👤 FOLLOWING user @${candidate.targetUsername} (score: ${candidate.totalScore})`,
      {
        targetUserId: candidate.targetUserId,
        targetUsername: candidate.targetUsername,
        discoveryMethod: candidate.discoveryMethod,
        relevanceScore: candidate.relevanceScore,
      },
    )

    try {
      // Check if already following
      const existing = await db
        .select()
        .from(followActivityTable)
        .where(
          and(
            eq(followActivityTable.agentId, this.agentId),
            eq(followActivityTable.targetUserId, candidate.targetUserId),
            inArray(followActivityTable.status, ["queued", "followed"]),
          ),
        )
        .limit(1)

      if (existing.length > 0) {
        logger.warn(`[FollowScheduler] Already following @${candidate.targetUsername}, skipping`)

        // Mark candidate as skipped
        await db
          .update(followCandidatesTable)
          .set({ status: "skipped", updatedAt: new Date() })
          .where(eq(followCandidatesTable.id, candidate.id))

        return
      }

      // Log OAuth token info before attempting follow
      const oauthData =
        "oauthData" in this.agentData.credentials.data
          ? this.agentData.credentials.data.oauthData
          : undefined

      logger.info(`[FollowScheduler] OAuth token info:`, {
        hasAccessToken: !!oauthData?.accessToken,
        scope: oauthData?.scope || "unknown",
        expiresAt: oauthData?.expiresAt,
        hasFollowsWriteScope: oauthData?.scope?.includes("follows.write"),
      })

      // Call Twitter API to follow
      const result = await this.oauthClient.followUser(candidate.targetUserId)

      logger.info(`[FollowScheduler] ✅ Successfully followed @${candidate.targetUsername}`, result)

      // Create follow activity record
      const [followActivity] = await db
        .insert(followActivityTable)
        .values({
          agentId: this.agentId,
          targetUserId: candidate.targetUserId,
          targetUsername: candidate.targetUsername,
          targetName: candidate.targetName,
          targetBio: candidate.targetBio,
          targetFollowerCount: candidate.followerCount,
          targetFollowingCount: candidate.followingCount,
          status: "followed",
          followedAt: new Date(),
          source: candidate.discoveryMethod,
          discoveredFrom: candidate.discoveredFrom,
          relevanceScore: candidate.relevanceScore,
        })
        .returning()

      // Update candidate status
      await db
        .update(followCandidatesTable)
        .set({
          status: "followed",
          followActivityId: followActivity.id,
          updatedAt: new Date(),
        })
        .where(eq(followCandidatesTable.id, candidate.id))

      // Update settings metrics
      await db
        .update(followSettingsTable)
        .set({
          totalFollowed: sql`${followSettingsTable.totalFollowed} + 1`,
          lastFollowAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(followSettingsTable.agentId, this.agentId))

      this.lastFollowTime = new Date()

      logger.info(`[FollowScheduler] Follow completed for @${candidate.targetUsername}`)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      const rateLimitCooldownMs =
        error instanceof TwitterRateLimitError && error.resetAt
          ? Math.max(TwitterFollowScheduler.RATE_LIMIT_RESUME_BUFFER_MS, error.resetAt - Date.now())
          : null
      logger.error(`[FollowScheduler] Failed to follow @${candidate.targetUsername}:`, {
        error: errorMessage,
        targetUserId: candidate.targetUserId,
        candidateId: candidate.id,
      })

      // Check if it's a rate limit error
      const isRateLimitError =
        errorMessage.toLowerCase().includes("rate limit") ||
        errorMessage.toLowerCase().includes("too many requests") ||
        errorMessage.includes("429")

      // Check if it's an auth error
      const isAuthError =
        errorMessage.toLowerCase().includes("unauthorized") ||
        errorMessage.toLowerCase().includes("forbidden") ||
        errorMessage.includes("401") ||
        errorMessage.includes("403")

      // Create or update failed follow record
      try {
        // Check if there's already a failed record for this user (from previous retry)
        const existingFailure = await db
          .select()
          .from(followActivityTable)
          .where(
            and(
              eq(followActivityTable.agentId, this.agentId),
              eq(followActivityTable.targetUserId, candidate.targetUserId),
              eq(followActivityTable.status, "failed"),
            ),
          )
          .limit(1)

        if (existingFailure.length > 0) {
          // Update existing failed record with incremented retry count
          await db
            .update(followActivityTable)
            .set({
              errorMessage: errorMessage.substring(0, 500),
              retryCount: existingFailure[0].retryCount + 1,
              lastAttemptAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(followActivityTable.id, existingFailure[0].id))

          logger.warn(
            `[FollowScheduler] Incremented retry count to ${existingFailure[0].retryCount + 1} for @${candidate.targetUsername}`,
          )
        } else {
          // Create new failed follow record
          await db.insert(followActivityTable).values({
            agentId: this.agentId,
            targetUserId: candidate.targetUserId,
            targetUsername: candidate.targetUsername,
            targetName: candidate.targetName,
            status: "failed",
            source: candidate.discoveryMethod,
            discoveredFrom: candidate.discoveredFrom,
            relevanceScore: candidate.relevanceScore,
            errorMessage: errorMessage.substring(0, 500), // Limit error message length
            retryCount: 1, // Start at 1 (this is the first attempt)
            lastAttemptAt: new Date(),
          })
        }

        // Mark candidate as skipped
        await db
          .update(followCandidatesTable)
          .set({ status: "skipped", updatedAt: new Date() })
          .where(eq(followCandidatesTable.id, candidate.id))
      } catch (dbError) {
        logger.error(`[FollowScheduler] Failed to record error in database:`, dbError)
      }

      // Handle rate limit errors specially
      if (isRateLimitError && settings.pauseOnRateLimit) {
        await this.pauseScheduler("Rate limit exceeded", rateLimitCooldownMs ?? undefined)
        // Don't re-throw error after pausing - scheduler is stopped, return early
        return
      }

      // Handle auth errors
      if (isAuthError) {
        logger.error(`[FollowScheduler] Authentication error - user may need to re-authorize`, {
          agentId: this.agentId,
          error: errorMessage,
        })
        await this.pauseScheduler("Authentication failed - re-authorization required")
        // Don't re-throw error after pausing - scheduler is stopped, return early
        return
      }

      throw error
    }
  }

  /**
   * Unfollow a user
   */
  private async unfollowUser(
    followRecord: FollowActivity,
    settings: FollowSettings,
  ): Promise<void> {
    // Validate follow record data
    if (!followRecord.targetUserId || !followRecord.targetUsername) {
      logger.error(`[FollowScheduler] Invalid follow record - missing userId or username`, {
        followRecordId: followRecord.id,
        targetUserId: followRecord.targetUserId,
        targetUsername: followRecord.targetUsername,
      })
      return
    }

    // Double-check whitelist status (safety check)
    if (followRecord.isWhitelisted) {
      logger.warn(
        `[FollowScheduler] Attempted to unfollow whitelisted user @${followRecord.targetUsername}, skipping`,
        {
          followRecordId: followRecord.id,
          targetUserId: followRecord.targetUserId,
        },
      )
      return
    }

    logger.info(`[FollowScheduler] 🚫 UNFOLLOWING user @${followRecord.targetUsername}`, {
      targetUserId: followRecord.targetUserId,
      followedAt: followRecord.followedAt?.toISOString(),
      gracePeriodPassed: true,
      followRecordId: followRecord.id,
    })

    try {
      // Call Twitter API to unfollow
      const result = await this.oauthClient.unfollowUser(followRecord.targetUserId)

      logger.info(
        `[FollowScheduler] ✅ Successfully unfollowed @${followRecord.targetUsername}`,
        result,
      )

      // Update follow activity record
      await db
        .update(followActivityTable)
        .set({
          status: "unfollowed",
          unfollowedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(followActivityTable.id, followRecord.id))

      // Update settings metrics
      await db
        .update(followSettingsTable)
        .set({
          totalUnfollowed: sql`${followSettingsTable.totalUnfollowed} + 1`,
          lastUnfollowAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(followSettingsTable.agentId, this.agentId))

      this.lastUnfollowTime = new Date()

      logger.info(`[FollowScheduler] Unfollow completed for @${followRecord.targetUsername}`)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      const rateLimitCooldownMs =
        error instanceof TwitterRateLimitError && error.resetAt
          ? Math.max(TwitterFollowScheduler.RATE_LIMIT_RESUME_BUFFER_MS, error.resetAt - Date.now())
          : null
      logger.error(`[FollowScheduler] Failed to unfollow @${followRecord.targetUsername}:`, {
        error: errorMessage,
        targetUserId: followRecord.targetUserId,
        followRecordId: followRecord.id,
      })

      // Check if it's a rate limit error
      const isRateLimitError =
        errorMessage.toLowerCase().includes("rate limit") ||
        errorMessage.toLowerCase().includes("too many requests") ||
        errorMessage.includes("429")

      // Check if it's an auth error
      const isAuthError =
        errorMessage.toLowerCase().includes("unauthorized") ||
        errorMessage.toLowerCase().includes("forbidden") ||
        errorMessage.includes("401") ||
        errorMessage.includes("403")

      // Update error tracking
      try {
        await db
          .update(followActivityTable)
          .set({
            errorMessage: errorMessage.substring(0, 500), // Limit error message length
            retryCount: sql`${followActivityTable.retryCount} + 1`,
            lastAttemptAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(followActivityTable.id, followRecord.id))
      } catch (dbError) {
        logger.error(`[FollowScheduler] Failed to update error tracking in database:`, dbError)
      }

      // Handle rate limit errors specially
      if (isRateLimitError && settings.pauseOnRateLimit) {
        await this.pauseScheduler(
          "Rate limit exceeded during unfollow",
          rateLimitCooldownMs ?? undefined,
        )
        // Don't re-throw error after pausing - scheduler is stopped, return early
        return
      }

      // Handle auth errors
      if (isAuthError) {
        logger.error(
          `[FollowScheduler] Authentication error during unfollow - user may need to re-authorize`,
          {
            agentId: this.agentId,
            error: errorMessage,
          },
        )
        await this.pauseScheduler(
          "Authentication failed during unfollow - re-authorization required",
        )
        // Don't re-throw error after pausing - scheduler is stopped, return early
        return
      }

      throw error
    }
  }

  /**
   * Get follow settings for this agent
   */
  private async getSettings(): Promise<FollowSettings | null> {
    const [settings] = await db
      .select()
      .from(followSettingsTable)
      .where(eq(followSettingsTable.agentId, this.agentId))
      .limit(1)

    return settings || null
  }

  /**
   * Ensure follow settings exist for this agent
   */
  private async ensureSettingsExist(): Promise<void> {
    const existing = await this.getSettings()
    if (!existing) {
      await db.insert(followSettingsTable).values({
        agentId: this.agentId,
        enabled: false,
        mode: "disabled",
        gracePeriodDays: 7,
      })
      logger.info(`[FollowScheduler] Created default follow settings for agent ${this.agentId}`)
    }
  }

  /**
   * Get top candidates to follow
   */
  private async getTopCandidates(
    limit: number,
    minRelevanceScore: number,
  ): Promise<FollowCandidate[]> {
    const candidates = await db
      .select()
      .from(followCandidatesTable)
      .where(
        and(
          eq(followCandidatesTable.agentId, this.agentId),
          eq(followCandidatesTable.status, "pending"),
          gte(followCandidatesTable.totalScore, minRelevanceScore),
          gte(followCandidatesTable.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(followCandidatesTable.totalScore))
      .limit(limit)

    return candidates
  }

  /**
   * Get users ready to unfollow (past grace period)
   */
  private async getUsersReadyToUnfollow(
    limit: number,
    gracePeriodDays: number,
  ): Promise<FollowActivity[]> {
    const now = new Date()
    const gracePeriodDate = new Date()
    gracePeriodDate.setDate(gracePeriodDate.getDate() - gracePeriodDays)

    logger.info(`[FollowScheduler] getUsersReadyToUnfollow - Grace Period Calculation:`, {
      gracePeriodDays,
      currentTime: now.toISOString(),
      gracePeriodDate: gracePeriodDate.toISOString(),
      description: `Users followed BEFORE ${gracePeriodDate.toISOString()} are eligible for unfollow`,
    })

    let users = await db
      .select()
      .from(followActivityTable)
      .where(
        and(
          eq(followActivityTable.agentId, this.agentId),
          eq(followActivityTable.status, "followed"),
          eq(followActivityTable.isWhitelisted, false),
          lt(followActivityTable.followedAt, gracePeriodDate),
        ),
      )
      .orderBy(followActivityTable.followedAt) // Oldest first
      .limit(limit)

    logger.info(
      `[FollowScheduler] getUsersReadyToUnfollow - Query returned ${users.length} users past grace period`,
    )

    if (users.length === 0) {
      logger.info(`[FollowScheduler] getUsersReadyToUnfollow - No users past grace period found`)
      return users
    }

    const targetIds = users.map((user) => user.targetUserId).filter((id): id is string => !!id)

    if (targetIds.length === 0) {
      return users
    }

    const settings = await this.getSettings()
    const policy = settings?.unfollowPolicy ?? "unfollow_all_after_grace"

    logger.info(`[FollowScheduler] getUsersReadyToUnfollow - Unfollow Policy: ${policy}`)

    if (policy === "never_unfollow") {
      logger.info(`[FollowScheduler] Unfollow policy set to never_unfollow, skipping all unfollows`)
      return []
    }

    const shouldFilterNonReciprocators =
      policy === "keep_mutual_engagers" || policy === "non_reciprocators_only"

    if (shouldFilterNonReciprocators) {
      logger.info(
        `[FollowScheduler] getUsersReadyToUnfollow - Filtering by reciprocators (policy: ${policy})`,
      )

      const followerSet = await this.getAgentFollowerIdSet()
      logger.info(
        `[FollowScheduler] getUsersReadyToUnfollow - Agent has ${followerSet.size} followers`,
      )

      const nonReciprocators: FollowActivity[] = []
      const now = new Date()

      for (const user of users) {
        if (!user.targetUserId) continue

        const didFollowBack = followerSet.has(user.targetUserId)

        // Persist follow-back status for reporting
        await db
          .update(followActivityTable)
          .set({
            didFollowBack,
            updatedAt: now,
          })
          .where(eq(followActivityTable.id, user.id))

        if (!didFollowBack) {
          nonReciprocators.push(user)
          logger.info(
            `[FollowScheduler] getUsersReadyToUnfollow - @${user.targetUsername} did NOT follow back - added to unfollow list`,
          )
        } else {
          logger.info(
            `[FollowScheduler] getUsersReadyToUnfollow - @${user.targetUsername} DID follow back - keeping`,
          )
        }
      }

      users = nonReciprocators
      logger.info(
        `[FollowScheduler] getUsersReadyToUnfollow - After reciprocator filter: ${users.length} users remain`,
      )
    }

    if (users.length === 0) {
      logger.info(
        `[FollowScheduler] getUsersReadyToUnfollow - No users left after policy filtering`,
      )
      return users
    }

    // Retain recent engagers (within last 3 days)
    if (policy !== "keep_mutual_engagers") {
      logger.info(
        `[FollowScheduler] getUsersReadyToUnfollow - Skipping engagement filter (policy: ${policy})`,
      )
      logger.info(
        `[FollowScheduler] getUsersReadyToUnfollow - Final count: ${users.length} users eligible for unfollow`,
      )
      return users
    }

    logger.info(
      `[FollowScheduler] getUsersReadyToUnfollow - Checking recent engagement (last 3 days)`,
    )

    const recentEngagementWindow = new Date(
      Date.now() - TwitterFollowScheduler.RECENT_ENGAGEMENT_WINDOW_MS,
    )

    logger.info(`[FollowScheduler] getUsersReadyToUnfollow - Engagement window:`, {
      startDate: recentEngagementWindow.toISOString(),
      endDate: new Date().toISOString(),
    })

    const recentEngagers = await db
      .select({ targetUserId: memoriesTable.targetUserId })
      .from(memoriesTable)
      .where(
        and(
          eq(memoriesTable.agentId, this.agentId),
          inArray(memoriesTable.action, TwitterFollowScheduler.RECENT_ENGAGEMENT_ACTIONS),
          gte(memoriesTable.createdAt, recentEngagementWindow),
          inArray(memoriesTable.targetUserId, targetIds),
        ),
      )

    logger.info(
      `[FollowScheduler] getUsersReadyToUnfollow - Found ${recentEngagers.length} recent engagement records`,
    )

    if (recentEngagers.length > 0) {
      const engagedSet = new Set(
        recentEngagers.map((memory) => memory.targetUserId).filter((id): id is string => !!id),
      )

      if (engagedSet.size > 0) {
        const beforeFilter = users.length
        users = users.filter((user) => {
          const hasEngagement = engagedSet.has(user.targetUserId ?? "")
          if (hasEngagement) {
            logger.info(
              `[FollowScheduler] getUsersReadyToUnfollow - @${user.targetUsername} has recent engagement - keeping`,
            )
          }
          return !hasEngagement
        })

        logger.info(
          `[FollowScheduler] getUsersReadyToUnfollow - After engagement filter: ${users.length}/${beforeFilter} users remain`,
        )

        if (users.length === 0) {
          logger.info(`[FollowScheduler] All potential unfollows had recent engagement, skipping`)
          return users
        }
      }
    }

    logger.info(
      `[FollowScheduler] getUsersReadyToUnfollow - Final count: ${users.length} users eligible for unfollow`,
    )
    return users
  }

  private async getAgentFollowerIdSet(): Promise<Set<string>> {
    const cacheTtlMs = 5 * 60 * 1000 // 5 minutes

    if (this.cachedFollowerIds && Date.now() - this.cachedFollowerIds.fetchedAt < cacheTtlMs) {
      return this.cachedFollowerIds.data
    }

    const followerIds = await this.oauthClient.getFollowerIds(1000)
    const followerSet = new Set(followerIds)
    this.cachedFollowerIds = {
      data: followerSet,
      fetchedAt: Date.now(),
    }
    return followerSet
  }

  /**
   * Get current stats for today
   */
  private async getStats(): Promise<FollowSchedulerStats> {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    // Count follows today
    const followsResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(followActivityTable)
      .where(
        and(
          eq(followActivityTable.agentId, this.agentId),
          eq(followActivityTable.status, "followed"),
          gte(followActivityTable.followedAt, today),
        ),
      )

    // Count unfollows today
    const unfollowsResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(followActivityTable)
      .where(
        and(
          eq(followActivityTable.agentId, this.agentId),
          eq(followActivityTable.status, "unfollowed"),
          gte(followActivityTable.unfollowedAt, today),
        ),
      )

    // Count current following
    const followingResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(followActivityTable)
      .where(
        and(
          eq(followActivityTable.agentId, this.agentId),
          eq(followActivityTable.status, "followed"),
        ),
      )

    // Count available candidates
    const candidatesResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(followCandidatesTable)
      .where(
        and(
          eq(followCandidatesTable.agentId, this.agentId),
          eq(followCandidatesTable.status, "pending"),
          gte(followCandidatesTable.expiresAt, new Date()),
        ),
      )

    return {
      followsToday: Number(followsResult[0]?.count || 0),
      unfollowsToday: Number(unfollowsResult[0]?.count || 0),
      totalFollowing: Number(followingResult[0]?.count || 0),
      candidatesAvailable: Number(candidatesResult[0]?.count || 0),
    }
  }

  /**
   * Get recent error count (last hour)
   */
  private async getRecentErrorCount(): Promise<number> {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)

    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(followActivityTable)
      .where(
        and(
          eq(followActivityTable.agentId, this.agentId),
          eq(followActivityTable.status, "failed"),
          gte(followActivityTable.lastAttemptAt, oneHourAgo),
        ),
      )

    return Number(result[0]?.count || 0)
  }

  /**
   * Pause the scheduler due to errors or rate limits
   */
  private async pauseScheduler(reason: string, cooldownMs?: number): Promise<void> {
    logger.warn(`[FollowScheduler] Pausing scheduler for agent ${this.agentId}: ${reason}`)

    await db
      .update(followSettingsTable)
      .set({
        isPaused: true,
        pausedReason: reason,
        pausedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(followSettingsTable.agentId, this.agentId))

    await this.stop(false)

    // If paused due to rate limit, schedule auto-resume after cooldown
    const reasonLower = reason.toLowerCase()
    if (reasonLower.includes("rate limit")) {
      const rawCooldown =
        typeof cooldownMs === "number" && !Number.isNaN(cooldownMs)
          ? cooldownMs
          : TwitterFollowScheduler.RATE_LIMIT_COOLDOWN_MS
      const effectiveCooldown = Math.max(
        TwitterFollowScheduler.RATE_LIMIT_RESUME_BUFFER_MS,
        rawCooldown,
      )
      this.scheduleAutoResume(effectiveCooldown)
    }
  }

  /**
   * Get random delay between min and max seconds
   */
  private getRandomDelay(minSeconds: number, maxSeconds: number): number {
    return Math.floor(Math.random() * (maxSeconds - minSeconds + 1)) + minSeconds
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  /**
   * Compute exponential backoff with small jitter
   */
  private getBackoffDelayMs(streak: number): number {
    if (streak <= 0) return 0
    const pure = Math.min(
      TwitterFollowScheduler.BACKOFF_BASE_MS * Math.pow(2, streak - 1),
      TwitterFollowScheduler.BACKOFF_MAX_MS,
    )
    const jitter = pure * 0.1
    const min = Math.max(0, pure - jitter)
    const max = pure + jitter
    return Math.floor(min + Math.random() * (max - min))
  }

  /**
   * Schedule automatic resume after cooldown:
   * - If still paused for rate limit, clear pause columns in follow_settings
   * - Restart the scheduler
   */
  private scheduleAutoResume(cooldownMs: number): void {
    if (this.autoResumeTimeout) {
      clearTimeout(this.autoResumeTimeout)
      this.autoResumeTimeout = null
    }

    const resumeInMs = Math.max(0, cooldownMs)
    const resumeInSeconds = Math.round(resumeInMs / 1000)
    const resumeMessage =
      resumeInSeconds >= 60
        ? `${Math.round(resumeInSeconds / 60)} minute(s)`
        : `${resumeInSeconds} second(s)`

    logger.info(
      `[FollowScheduler] Scheduling auto-resume in ${resumeMessage} for agent ${this.agentId}`,
    )

    this.autoResumeTimeout = setTimeout(async () => {
      try {
        logger.info(`[FollowScheduler] Attempting auto-resume for agent ${this.agentId}`)
        const settings = await this.getSettings()
        if (!settings) {
          logger.warn(
            `[FollowScheduler] Auto-resume skipped (no settings found) for agent ${this.agentId}`,
          )
          return
        }

        const stillRateLimitPaused =
          settings.isPaused && (settings.pausedReason || "").toLowerCase().includes("rate limit")

        if (!stillRateLimitPaused) {
          logger.info(
            `[FollowScheduler] Auto-resume not needed (not paused or different reason) for agent ${this.agentId}`,
          )
          return
        }

        // Clear pause fields and update timestamps
        await db
          .update(followSettingsTable)
          .set({
            isPaused: false,
            pausedReason: null,
            pausedAt: null,
            updatedAt: new Date(),
          })
          .where(eq(followSettingsTable.agentId, this.agentId))

        logger.info(
          `[FollowScheduler] Cleared pause state after cooldown, restarting scheduler for agent ${this.agentId}`,
        )

        // Restart scheduler
        await this.start()
      } catch (error) {
        logger.error(`[FollowScheduler] Error during auto-resume for agent ${this.agentId}:`, error)
      } finally {
        if (this.autoResumeTimeout) {
          clearTimeout(this.autoResumeTimeout)
          this.autoResumeTimeout = null
        }
      }
    }, resumeInMs)
  }

  /**
   * Clean up failed follow attempts and reset them for retry
   * @param maxRetries - Maximum number of retries allowed (default: 3)
   * @param olderThanMinutes - Only reset attempts older than this many minutes (default: 60)
   */
  async retryFailedFollows(
    maxRetries: number = 3,
    olderThanMinutes: number = 60,
  ): Promise<{
    deleted: number
    reset: number
  }> {
    logger.info(`[FollowScheduler] Cleaning up failed follow attempts for agent ${this.agentId}`)

    try {
      const cutoffTime = new Date(Date.now() - olderThanMinutes * 60 * 1000)

      // 1. Delete failed records that have exceeded max retries
      const permanentFailures = await db
        .select()
        .from(followActivityTable)
        .where(
          and(
            eq(followActivityTable.agentId, this.agentId),
            eq(followActivityTable.status, "failed"),
            gte(followActivityTable.retryCount, maxRetries),
          ),
        )

      let deletedCount = 0
      if (permanentFailures.length > 0) {
        const idsToDelete = permanentFailures.map((f) => f.id)
        await db
          .delete(followActivityTable)
          .where(
            and(
              eq(followActivityTable.agentId, this.agentId),
              inArray(followActivityTable.id, idsToDelete),
            ),
          )
        deletedCount = permanentFailures.length
        logger.info(
          `[FollowScheduler] Deleted ${deletedCount} permanent failures (max retries exceeded)`,
        )
      }

      // 2. Get failed records that can be retried
      const retriableFailures = await db
        .select()
        .from(followActivityTable)
        .where(
          and(
            eq(followActivityTable.agentId, this.agentId),
            eq(followActivityTable.status, "failed"),
            lt(followActivityTable.retryCount, maxRetries),
            lt(followActivityTable.lastAttemptAt, cutoffTime),
          ),
        )

      let resetCount = 0
      if (retriableFailures.length > 0) {
        // Delete the failed records so they can be retried
        const idsToReset = retriableFailures.map((f) => f.id)
        await db
          .delete(followActivityTable)
          .where(
            and(
              eq(followActivityTable.agentId, this.agentId),
              inArray(followActivityTable.id, idsToReset),
            ),
          )

        // Reset the corresponding candidates back to pending
        const userIdsToReset = retriableFailures.map((f) => f.targetUserId)
        await db
          .update(followCandidatesTable)
          .set({
            status: "pending",
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(followCandidatesTable.agentId, this.agentId),
              inArray(followCandidatesTable.targetUserId, userIdsToReset),
              eq(followCandidatesTable.status, "skipped"),
            ),
          )

        resetCount = retriableFailures.length
        logger.info(`[FollowScheduler] Reset ${resetCount} failed follows for retry`)
      }

      logger.info(
        `[FollowScheduler] Cleanup complete: ${deletedCount} deleted, ${resetCount} reset for retry`,
      )

      return {
        deleted: deletedCount,
        reset: resetCount,
      }
    } catch (error) {
      logger.error(`[FollowScheduler] Error during failed follow cleanup:`, error)
      throw error
    }
  }

  /**
   * Clear ALL failed follow attempts for this agent (nuclear option for testing/debugging)
   */
  async clearAllFailedFollows(): Promise<number> {
    logger.warn(`[FollowScheduler] Clearing ALL failed follows for agent ${this.agentId}`)

    try {
      // Get all failed records
      const failedRecords = await db
        .select()
        .from(followActivityTable)
        .where(
          and(
            eq(followActivityTable.agentId, this.agentId),
            eq(followActivityTable.status, "failed"),
          ),
        )

      if (failedRecords.length === 0) {
        logger.info(`[FollowScheduler] No failed records to clear`)
        return 0
      }

      // Delete all failed records
      await db
        .delete(followActivityTable)
        .where(
          and(
            eq(followActivityTable.agentId, this.agentId),
            eq(followActivityTable.status, "failed"),
          ),
        )

      // Reset all skipped candidates back to pending
      await db
        .update(followCandidatesTable)
        .set({
          status: "pending",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(followCandidatesTable.agentId, this.agentId),
            eq(followCandidatesTable.status, "skipped"),
          ),
        )

      logger.info(
        `[FollowScheduler] Cleared ${failedRecords.length} failed records and reset candidates`,
      )

      return failedRecords.length
    } catch (error) {
      logger.error(`[FollowScheduler] Error clearing failed follows:`, error)
      throw error
    }
  }

  /**
   * Get scheduler status
   */
  async getStatus(): Promise<{
    isRunning: boolean
    settings: FollowSettings | null
    stats: FollowSchedulerStats
  }> {
    const settings = await this.getSettings()
    const stats = await this.getStats()

    return {
      isRunning: this.isRunning,
      settings,
      stats,
    }
  }
}
