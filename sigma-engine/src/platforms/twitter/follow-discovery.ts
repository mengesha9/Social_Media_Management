/**
 * Twitter Follow Discovery Service
 *
 * Discovers and scores relevant users to follow based on:
 * - Post engagers (users who interact with agent's content)
 * - Similar account followers (users who follow similar accounts)
 * - Topic relevance (users who post about similar topics)
 * - Mutual engagement (users who have engaged with the agent)
 */

import {
  and,
  charactersTable,
  db,
  eq,
  followActivityTable,
  followCandidatesTable,
  type FollowSettings,
  followSimilarAccountsTable,
  gte,
  inArray,
  InferSelectModel,
  lt,
  memoriesTable,
} from "@squib/db"
import logger from "@squib/logger"
import { TwitterOAuthClient, TwitterRateLimitError } from "@squib/twitter-oauth"
import { FullTwitterAgent } from "../../types/agent"

type Character = InferSelectModel<typeof charactersTable>

interface UserProfile {
  userId: string
  username: string
  name: string
  bio: string
  profileImageUrl?: string
  followerCount: number
  followingCount: number
  tweetCount: number
  isVerified: boolean
  accountCreatedAt?: Date
}

interface ScoredCandidate extends UserProfile {
  relevanceScore: number
  activityScore: number
  healthScore: number
  engagementScore: number
  totalScore: number
  discoveryMethod:
    | "post_engagers"
    | "similar_followers"
    | "topic_search"
    | "manual_upload"
    | "community"
  discoveredFrom?: string
  discoveryContext?: string
}

export class TwitterFollowDiscoveryService {
  private agentData: FullTwitterAgent
  private oauthClient: TwitterOAuthClient
  private agentId: string
  private character: Character

  constructor(agentData: FullTwitterAgent, oauthClient: TwitterOAuthClient) {
    this.agentData = agentData
    this.oauthClient = oauthClient
    this.agentId = agentData.id
    this.character = agentData.character
  }

  /**
   * Manual/CSV candidate ingestion
   * - Resolves usernames to profiles (if provided)
   * - Validates user IDs
   * - Scores, de-dupes, stores as manual_upload
   */
  async importManualCandidates(input: {
    usernames?: string[]
    userIds?: string[]
    label?: string
  }): Promise<{
    provided: number
    resolved: number
    stored: number
    skippedExisting: number
    errors: number
  }> {
    const usernames = Array.isArray(input.usernames) ? input.usernames : []
    const rawIds = Array.isArray(input.userIds) ? input.userIds : []
    const label = input.label?.trim() || "manual"

    let errors = 0
    const profiles: Array<{
      userId: string
      username: string
      name: string
      bio: string
      profileImageUrl?: string
      followerCount: number
      followingCount: number
      tweetCount: number
      isVerified: boolean
      accountCreatedAt?: Date
    }> = []

    // Resolve usernames → profiles (batched)
    try {
      if (usernames.length > 0) {
        const resolved = await this.oauthClient.getUsersByUsernames(usernames)
        profiles.push(...resolved)
      }
    } catch (error) {
      logger.error(`[FollowDiscovery] Error resolving usernames:`, error)
      errors++
    }

    // Add raw numeric user IDs as minimal profiles (if no username available)
    for (const id of rawIds) {
      const trimmed = String(id || "").trim()
      if (!/^\d+$/.test(trimmed)) {
        // Skip non-numeric IDs
        continue
      }

      // Avoid duplicates with any resolved usernames
      if (profiles.some((p) => p.userId === trimmed)) {
        continue
      }

      profiles.push({
        userId: trimmed,
        username: `unknown_${trimmed.substring(0, 8)}`,
        name: `User ID ${trimmed.substring(0, 8)}...`,
        bio: "",
        followerCount: 0,
        followingCount: 0,
        tweetCount: 0,
        isVerified: false,
      })
    }

    if (profiles.length === 0) {
      return {
        provided: usernames.length + rawIds.length,
        resolved: 0,
        stored: 0,
        skippedExisting: 0,
        errors,
      }
    }

    // Convert to scored candidates
    const candidates = profiles.map((profile) => {
      const scored = this.scoreCandidate({
        userId: profile.userId,
        username: profile.username,
        name: profile.name,
        bio: profile.bio,
        profileImageUrl: profile.profileImageUrl,
        followerCount: profile.followerCount,
        followingCount: profile.followingCount,
        tweetCount: profile.tweetCount,
        isVerified: profile.isVerified,
        accountCreatedAt: profile.accountCreatedAt,
      })
      scored.discoveryMethod = "manual_upload"
      scored.discoveryContext = `Manual upload: ${label}`
      scored.discoveredFrom = label
      // Ensure manual uploads pass relevance filters by assigning a high total score
      scored.totalScore = 1.0
      // Optionally boost relevance to align with user intent (curated list)
      scored.relevanceScore = 1.0
      return scored
    })

    // De-duplicate vs existing follows/candidates
    const filtered = await this.filterExistingFollows(candidates)
    const skippedExisting = candidates.length - filtered.length

    // Store
    const stored = await this.storeCandidates(filtered)

    logger.info(`[FollowDiscovery] Manual import summary`, {
      provided: usernames.length + rawIds.length,
      resolved: profiles.length,
      stored,
      skippedExisting,
      errors,
      label,
    })

    return {
      provided: usernames.length + rawIds.length,
      resolved: profiles.length,
      stored,
      skippedExisting,
      errors,
    }
  }

  /**
   * Run discovery process to find and score candidates
   */
  async runDiscovery(settings: FollowSettings): Promise<{
    discovered: number
    scored: number
    stored: number
  }> {
    logger.info(`[FollowDiscovery] Starting discovery for agent ${this.agentId}`)
    logger.info(`[FollowDiscovery] Mode: ${settings.mode}`)

    try {
      let candidates: ScoredCandidate[] = []

      const similarFollowers = await this.discoverFromSimilarAccounts()
      candidates.push(...similarFollowers)
      logger.info(
        `[FollowDiscovery] Found ${similarFollowers.length} followers of similar accounts`,
      )

      // Strategy 1: Discover from post engagers (users who engage with our posts)
      logger.info(`[FollowDiscovery] Discovering from post engagers...`)
      const postEngagers = await this.discoverFromPostEngagers()
      candidates.push(...postEngagers)
      logger.info(`[FollowDiscovery] Found ${postEngagers.length} post engagers`)

      // Strategy 2: Discover from memories (users we've interacted with)
      logger.info(`[FollowDiscovery] Discovering from interaction history...`)
      const memoryUsers = await this.discoverFromMemories()
      candidates.push(...memoryUsers)
      logger.info(`[FollowDiscovery] Found ${memoryUsers.length} users from memories`)

      // Strategy 3: Topic-based discovery from public conversations
      logger.info(`[FollowDiscovery] Discovering from topic search...`)
      const topicCandidates = await this.discoverFromTopicSearch(settings)
      candidates.push(...topicCandidates)
      logger.info(`[FollowDiscovery] Found ${topicCandidates.length} topic-based candidates`)

      // Deduplicate candidates by userId
      const uniqueCandidates = this.deduplicateCandidates(candidates)
      logger.info(`[FollowDiscovery] Deduplicated to ${uniqueCandidates.length} unique candidates`)

      // Filter out users we're already following or have attempted to follow
      const filteredCandidates = await this.filterExistingFollows(uniqueCandidates)
      logger.info(`[FollowDiscovery] Filtered to ${filteredCandidates.length} new candidates`)

      // Filter by minimum relevance score
      const qualifiedCandidates = filteredCandidates.filter(
        (c) => c.totalScore >= settings.minRelevanceScore,
      )
      logger.info(
        `[FollowDiscovery] ${qualifiedCandidates.length} candidates meet minimum score threshold`,
      )

      // Store candidates in database
      const storedCount = await this.storeCandidates(qualifiedCandidates)

      logger.info(
        `[FollowDiscovery] Discovery complete: ${candidates.length} discovered, ${qualifiedCandidates.length} scored, ${storedCount} stored`,
      )

      return {
        discovered: candidates.length,
        scored: qualifiedCandidates.length,
        stored: storedCount,
      }
    } catch (error) {
      logger.error(`[FollowDiscovery] Error during discovery:`, error)
      throw error
    }
  }

  /**
   * Discover users who have engaged with agent's posts
   */
  private async discoverFromPostEngagers(): Promise<ScoredCandidate[]> {
    try {
      // Get recent memories of users who engaged with our content
      // Look for likes, replies, quotes, reposts of our posts
      const recentEngagements = await db
        .select()
        .from(memoriesTable)
        .where(
          and(
            eq(memoriesTable.agentId, this.agentId),
            eq(memoriesTable.platform, "twitter"),
            inArray(memoriesTable.action, ["like", "reply", "quote", "repost", "fetch"]),
            gte(
              memoriesTable.createdAt,
              new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
            ),
          ),
        )
        .limit(500)

      logger.info(`[FollowDiscovery] Found ${recentEngagements.length} recent engagement memories`)

      // Extract unique user IDs from memories
      const userIds = new Set<string>()
      const userContextMap = new Map<string, string>()

      for (const memory of recentEngagements) {
        const oauthUserId =
          "oauthData" in this.agentData.credentials.data
            ? this.agentData.credentials.data.oauthData?.userId
            : undefined

        if (memory.targetUserId && memory.targetUserId !== oauthUserId) {
          // VALIDATION: Only accept numeric user IDs (Twitter user IDs are all numbers)
          // Skip usernames that were incorrectly stored as targetUserId
          const isNumericId = /^\d+$/.test(memory.targetUserId)

          if (!isNumericId) {
            logger.warn(
              `[FollowDiscovery] Skipping invalid targetUserId (not numeric): ${memory.targetUserId}`,
            )
            continue
          }

          userIds.add(memory.targetUserId)

          // Store context about how we discovered them
          if (!userContextMap.has(memory.targetUserId)) {
            userContextMap.set(
              memory.targetUserId,
              `Engaged with our content via ${memory.action}: ${memory.content?.substring(0, 100)}`,
            )
          }
        }
      }

      logger.info(`[FollowDiscovery] Extracted ${userIds.size} unique user IDs from engagements`)

      // Filter out users we're already following or have as candidates BEFORE fetching profiles
      const userIdsArray = Array.from(userIds).slice(0, 100) // Limit to 100
      if (userIdsArray.length === 0) {
        return []
      }

      // Pre-filter: Check database BEFORE making API calls
      const existingUserIds = await this.getExistingUserIds(userIdsArray)
      const filteredUserIds = userIdsArray.filter((id) => !existingUserIds.has(id))

      if (filteredUserIds.length === 0) {
        logger.info(
          `[FollowDiscovery] All ${userIdsArray.length} users already exist in database, skipping profile fetch`,
        )
        return []
      }

      logger.info(
        `[FollowDiscovery] Pre-filtered: ${userIdsArray.length} -> ${filteredUserIds.length} (skipped ${userIdsArray.length - filteredUserIds.length} existing users)`,
      )

      // Fetch real user profiles from Twitter API (only for new users)
      let profiles: Array<{
        userId: string
        username: string
        name: string
        bio: string
        profileImageUrl?: string
        followerCount: number
        followingCount: number
        tweetCount: number
        isVerified: boolean
        accountCreatedAt?: Date
      }> = []

      try {
        logger.info(
          `[FollowDiscovery] Fetching ${filteredUserIds.length} user profiles from Twitter API...`,
        )
        profiles = await this.oauthClient.getUsersByIds(filteredUserIds)
        logger.info(`[FollowDiscovery] Successfully fetched ${profiles.length} user profiles`)
      } catch (error) {
        logger.error(`[FollowDiscovery] Error fetching user profiles:`, error)
        // Continue with empty profiles - will skip this discovery method
        return []
      }

      // Create scored candidates from real profiles
      const candidates: ScoredCandidate[] = []

      for (const profile of profiles) {
        try {
          const candidate = this.scoreCandidate({
            userId: profile.userId,
            username: profile.username,
            name: profile.name,
            bio: profile.bio,
            profileImageUrl: profile.profileImageUrl,
            followerCount: profile.followerCount,
            followingCount: profile.followingCount,
            tweetCount: profile.tweetCount,
            isVerified: profile.isVerified,
            accountCreatedAt: profile.accountCreatedAt,
          })

          candidate.discoveryMethod = "post_engagers"
          candidate.discoveryContext = userContextMap.get(profile.userId)
          candidate.discoveredFrom = undefined

          candidates.push(candidate)
        } catch (error) {
          logger.warn(
            `[FollowDiscovery] Error scoring candidate for user ${profile.userId}:`,
            error,
          )
        }
      }

      return candidates
    } catch (error) {
      logger.error(`[FollowDiscovery] Error discovering post engagers:`, error)
      return []
    }
  }

  /**
   * Discover users from memory/interaction history
   */
  private async discoverFromMemories(): Promise<ScoredCandidate[]> {
    try {
      // Get users we've had positive interactions with but haven't followed yet
      const interactionMemories = await db
        .select()
        .from(memoriesTable)
        .where(
          and(
            eq(memoriesTable.agentId, this.agentId),
            eq(memoriesTable.platform, "twitter"),
            inArray(memoriesTable.action, ["reply", "quote", "like"]),
            gte(
              memoriesTable.createdAt,
              new Date(Date.now() - 60 * 24 * 60 * 60 * 1000), // Last 60 days
            ),
          ),
        )
        .limit(200)

      const userIds = new Set<string>()
      const userEngagementCount = new Map<string, number>()
      const userContextMap = new Map<string, string>()

      for (const memory of interactionMemories) {
        const oauthUserId =
          "oauthData" in this.agentData.credentials.data
            ? this.agentData.credentials.data.oauthData?.userId
            : undefined

        if (memory.targetUserId && memory.targetUserId !== oauthUserId) {
          // VALIDATION: Only accept numeric user IDs (Twitter user IDs are all numbers)
          // Skip usernames that were incorrectly stored as targetUserId
          const isNumericId = /^\d+$/.test(memory.targetUserId)

          if (!isNumericId) {
            logger.warn(
              `[FollowDiscovery] Skipping invalid targetUserId (not numeric): ${memory.targetUserId}`,
            )
            continue
          }

          userIds.add(memory.targetUserId)

          // Count engagements
          const currentCount = userEngagementCount.get(memory.targetUserId) || 0
          userEngagementCount.set(memory.targetUserId, currentCount + 1)

          // Store context
          if (!userContextMap.has(memory.targetUserId)) {
            userContextMap.set(
              memory.targetUserId,
              `Had ${currentCount + 1} interactions: ${memory.action} on "${memory.content?.substring(0, 80)}"`,
            )
          }
        }
      }

      // Filter out users we're already following or have as candidates BEFORE fetching profiles
      const userIdsArray = Array.from(userIds).slice(0, 100) // Limit to 100
      if (userIdsArray.length === 0) {
        return []
      }

      // Pre-filter: Check database BEFORE making API calls
      const existingUserIds = await this.getExistingUserIds(userIdsArray)
      const filteredUserIds = userIdsArray.filter((id) => !existingUserIds.has(id))

      if (filteredUserIds.length === 0) {
        logger.info(
          `[FollowDiscovery] All ${userIdsArray.length} users from memories already exist in database, skipping profile fetch`,
        )
        return []
      }

      logger.info(
        `[FollowDiscovery] Pre-filtered memories: ${userIdsArray.length} -> ${filteredUserIds.length} (skipped ${userIdsArray.length - filteredUserIds.length} existing users)`,
      )

      // Fetch real user profiles from Twitter API (only for new users)
      let profiles: Array<{
        userId: string
        username: string
        name: string
        bio: string
        profileImageUrl?: string
        followerCount: number
        followingCount: number
        tweetCount: number
        isVerified: boolean
        accountCreatedAt?: Date
      }> = []

      try {
        logger.info(
          `[FollowDiscovery] Fetching ${filteredUserIds.length} user profiles from memories...`,
        )
        profiles = await this.oauthClient.getUsersByIds(filteredUserIds)
        logger.info(
          `[FollowDiscovery] Successfully fetched ${profiles.length} user profiles from memories`,
        )
      } catch (error) {
        logger.error(`[FollowDiscovery] Error fetching user profiles from memories:`, error)
        // Continue with empty profiles - will skip this discovery method
        return []
      }

      // Create scored candidates from real profiles
      const candidates: ScoredCandidate[] = []

      for (const profile of profiles) {
        try {
          const engagementCount = userEngagementCount.get(profile.userId) || 0

          // Higher engagement score for users we've interacted with more
          const engagementBonus = Math.min(engagementCount * 0.1, 0.3)

          const candidate = this.scoreCandidate({
            userId: profile.userId,
            username: profile.username,
            name: profile.name,
            bio: profile.bio,
            profileImageUrl: profile.profileImageUrl,
            followerCount: profile.followerCount,
            followingCount: profile.followingCount,
            tweetCount: profile.tweetCount,
            isVerified: profile.isVerified,
            accountCreatedAt: profile.accountCreatedAt,
          })

          // Adjust engagement score with bonus
          candidate.engagementScore = Math.min(1.0, candidate.engagementScore + engagementBonus)
          // Recalculate total score with updated engagement score
          candidate.totalScore =
            candidate.relevanceScore * 0.4 +
            candidate.activityScore * 0.2 +
            candidate.healthScore * 0.2 +
            candidate.engagementScore * 0.2

          candidate.discoveryMethod = "post_engagers"
          candidate.discoveryContext = userContextMap.get(profile.userId)
          candidate.discoveredFrom = undefined

          candidates.push(candidate)
        } catch (error) {
          logger.warn(
            `[FollowDiscovery] Error scoring candidate for user ${profile.userId}:`,
            error,
          )
        }
      }

      return candidates
    } catch (error) {
      logger.error(`[FollowDiscovery] Error discovering from memories:`, error)
      return []
    }
  }

  /**
   * Discover users by searching public conversations around persona topics
   */
  private async discoverFromTopicSearch(settings: FollowSettings): Promise<ScoredCandidate[]> {
    try {
      const rawTopics = this.extractTopicsFromCharacter()
      const uniqueTopics = [...new Set(rawTopics.filter((topic) => !!topic && topic.length > 2))]

      if (uniqueTopics.length === 0) {
        logger.info("[FollowDiscovery] No topics available for topic_search discovery")
        return []
      }

      // Limit number of queries to avoid excessive API calls
      const maxTopics = Math.min(uniqueTopics.length, 5)
      const topicsToQuery = uniqueTopics.slice(0, maxTopics)
      const candidateMap = new Map<string, ScoredCandidate>()

      for (const topic of topicsToQuery) {
        const query = this.buildTopicQuery(topic, settings)

        // Skip empty queries (invalid topics)
        if (!query || query.trim().length === 0) {
          logger.warn(`[FollowDiscovery] Skipping invalid topic: "${topic}"`)
          continue
        }

        try {
          const results = await this.oauthClient.searchUsersByTopic(query, 40)

          for (const result of results) {
            const profile = result.profile
            if (!profile?.userId) continue

            if (candidateMap.has(profile.userId)) {
              continue
            }

            const scored = this.scoreCandidate({
              userId: profile.userId,
              username: profile.username,
              name: profile.name,
              bio: profile.bio,
              profileImageUrl: profile.profileImageUrl,
              followerCount: profile.followerCount,
              followingCount: profile.followingCount,
              tweetCount: profile.tweetCount,
              isVerified: profile.isVerified,
              accountCreatedAt: profile.accountCreatedAt,
            })

            scored.discoveryMethod = "topic_search"
            scored.discoveryContext = result.tweetText
              ? `Recent tweet: "${result.tweetText}"`
              : `Topic match: ${topic}`
            scored.discoveredFrom = topic

            candidateMap.set(profile.userId, scored)
          }
        } catch (error) {
          if (error instanceof TwitterRateLimitError) {
            logger.warn(
              `[FollowDiscovery] Topic search rate limited for query "${topic}". Will resume later.`,
              {
                resetAt: error.resetAt,
              },
            )
            break
          }

          logger.warn(`[FollowDiscovery] Error searching topic "${topic}":`, error)
        }
      }

      const base = Array.from(candidateMap.values())
      const freshened = await this.applyActivityFreshness(base, 14)
      return freshened
    } catch (error) {
      logger.error(`[FollowDiscovery] Error during topic search discovery:`, error)
      return []
    }
  }

  private buildTopicQuery(topic: string, settings: FollowSettings): string {
    const sanitized = topic.replace(/["']/g, "").trim()
    if (!sanitized || sanitized.length < 2) {
      // Skip very short topics as they're likely invalid
      return ""
    }

    // Twitter API v2 search requires proper query format
    // For single words, use the word directly without quotes (quotes are for exact phrases)
    // For multi-word topics, use quotes for exact phrase matching
    const isMultiWord = sanitized.includes(" ") || sanitized.length > 15

    // Build query: use quotes only for multi-word phrases, add language and exclude retweets
    const baseQuery = isMultiWord
      ? `"${sanitized}" lang:en -is:retweet`
      : `${sanitized} lang:en -is:retweet`

    // If follow settings include persona keywords in mode auto, broaden query slightly
    if (settings.mode === "auto") {
      return baseQuery
    }

    return baseQuery
  }

  /**
   * Discover followers of competitor / similar accounts
   */
  private async discoverFromSimilarAccounts(): Promise<ScoredCandidate[]> {
    try {
      const similarAccounts = await db
        .select()
        .from(followSimilarAccountsTable)
        .where(
          and(
            eq(followSimilarAccountsTable.agentId, this.agentId),
            eq(followSimilarAccountsTable.platform, "twitter"),
          ),
        )

      if (similarAccounts.length === 0) {
        return []
      }

      const oauthUserId =
        "oauthData" in this.agentData.credentials.data
          ? this.agentData.credentials.data.oauthData?.userId
          : undefined

      const uniqueCandidates = new Map<string, ScoredCandidate>()

      for (const similarAccount of similarAccounts) {
        try {
          const followers = await this.oauthClient.getFollowersForUser(
            similarAccount.targetAccountId,
            200,
          )

          followers.forEach((profile) => {
            if (!profile.userId) return
            if (profile.userId === oauthUserId) return

            if (uniqueCandidates.has(profile.userId)) {
              return
            }

            const scored = this.scoreCandidate(profile)
            scored.discoveryMethod = "similar_followers"
            scored.discoveryContext = `Follower of @${similarAccount.targetUsername ?? similarAccount.targetAccountId}`
            scored.discoveredFrom = similarAccount.targetAccountId

            uniqueCandidates.set(profile.userId, scored)
          })
        } catch (error) {
          logger.warn(
            `[FollowDiscovery] Error fetching followers for @${similarAccount.targetUsername ?? similarAccount.targetAccountId}:`,
            error,
          )
        }
      }

      const candidates = Array.from(uniqueCandidates.values())

      // Apply activity freshness (last tweet within lookback window)
      const freshened = await this.applyActivityFreshness(candidates, 14)
      return freshened
    } catch (error) {
      logger.error(`[FollowDiscovery] Error discovering similar account followers:`, error)
      return []
    }
  }

  /**
   * Score a user profile based on multiple factors
   */
  private scoreCandidate(profile: UserProfile): ScoredCandidate {
    // 1. Relevance Score (based on bio similarity to agent's topics)
    const relevanceScore = this.calculateRelevanceScore(profile)

    // 2. Activity Score (based on tweet count and account age)
    const activityScore = this.calculateActivityScore(profile)

    // 3. Health Score (based on follower/following ratio)
    const healthScore = this.calculateHealthScore(profile)

    // 4. Engagement Score (placeholder - would need API calls to get engagement data)
    const engagementScore = 0.5

    // Calculate weighted total score
    const totalScore =
      relevanceScore * 0.4 + // 40% weight on relevance
      activityScore * 0.2 + // 20% weight on activity
      healthScore * 0.2 + // 20% weight on health
      engagementScore * 0.2 // 20% weight on engagement

    return {
      ...profile,
      relevanceScore,
      activityScore,
      healthScore,
      engagementScore,
      totalScore,
      discoveryMethod: "post_engagers",
    }
  }

  /**
   * Adjust activity score based on last tweet recency.
   * If no tweet within lookbackDays, downscore activity and recompute total score.
   */
  private async applyActivityFreshness(
    candidates: ScoredCandidate[],
    lookbackDays: number,
  ): Promise<ScoredCandidate[]> {
    if (candidates.length === 0) return candidates

    // Only apply to non-manual uploads (manual already forced to 1.0)
    const target = candidates.filter(
      (c) => c.discoveryMethod === "similar_followers" || c.discoveryMethod === "topic_search",
    )
    if (target.length === 0) return candidates

    const ids = target.map((c) => c.userId)
    try {
      const map = await this.oauthClient.getLastTweetAtForUsers(ids, 1)
      const cutoff = Date.now() - lookbackDays * 24 * 60 * 60 * 1000

      for (const cand of candidates) {
        if (
          cand.discoveryMethod !== "similar_followers" &&
          cand.discoveryMethod !== "topic_search"
        ) {
          continue
        }
        const lastAt = map.get(cand.userId)
        const isFresh = !!lastAt && lastAt.getTime() >= cutoff

        // Set activityScore based on freshness; keep within [0,1]
        cand.activityScore = isFresh
          ? Math.max(cand.activityScore, 0.8)
          : Math.min(cand.activityScore, 0.2)

        // Recompute total score with same weights
        const relevance = typeof cand.relevanceScore === "number" ? cand.relevanceScore : 0
        const activity = typeof cand.activityScore === "number" ? cand.activityScore : 0
        const health = typeof cand.healthScore === "number" ? cand.healthScore : 0
        const engagement = typeof cand.engagementScore === "number" ? cand.engagementScore : 0.5
        cand.totalScore = relevance * 0.4 + activity * 0.2 + health * 0.2 + engagement * 0.2
      }
    } catch (error) {
      // If rate-limited or error, leave scores as-is
      logger.warn(`[FollowDiscovery] Activity freshness check failed:`, error)
    }

    return candidates
  }

  /**
   * Calculate relevance score based on bio and topics
   */
  private calculateRelevanceScore(profile: UserProfile): number {
    if (!profile.bio) return 0.3 // Low score for no bio

    const bio = profile.bio.toLowerCase()

    // Extract topics from character
    const topics = this.extractTopicsFromCharacter()

    // Count topic matches in bio
    let matches = 0
    for (const topic of topics) {
      if (bio.includes(topic.toLowerCase())) {
        matches++
      }
    }

    // Score: 0.3 base + 0.7 * (matches / topics)
    const score = 0.3 + 0.7 * Math.min(matches / Math.max(topics.length, 1), 1)

    return Math.max(0, Math.min(1, score))
  }

  /**
   * Calculate activity score based on tweets and account age
   */
  private calculateActivityScore(profile: UserProfile): number {
    // Active accounts should have reasonable tweet counts
    const tweetCount = profile.tweetCount || 0

    // Score based on tweet count (logarithmic scale)
    let score = 0
    if (tweetCount === 0) {
      score = 0.1 // Very inactive
    } else if (tweetCount < 10) {
      score = 0.3
    } else if (tweetCount < 100) {
      score = 0.5
    } else if (tweetCount < 1000) {
      score = 0.7
    } else if (tweetCount < 10000) {
      score = 0.9
    } else {
      score = 1.0
    }

    return score
  }

  /**
   * Calculate health score based on follower/following ratio
   * Accounts with 0 followers can still be good if they have bio, tweets, etc.
   */
  private calculateHealthScore(profile: UserProfile): number {
    const followers = profile.followerCount || 0
    const following = profile.followingCount || 0
    const tweetCount = profile.tweetCount || 0
    const hasBio = !!profile.bio && profile.bio.trim().length > 0

    // Special handling for new accounts (0 followers)
    // If they have bio and tweets, they might be legitimate new accounts
    if (followers === 0) {
      // New account with bio and some tweets = potentially good
      if (hasBio && tweetCount > 0) {
        return 0.6 // Neutral-positive score for new accounts with content
      }
      // New account with bio but no tweets = might be setting up
      if (hasBio) {
        return 0.5 // Neutral score
      }
      // New account with no bio and no tweets = suspicious
      return 0.3 // Lower score but still allow through if other scores are good
    }

    // Can't calculate ratio if not following anyone
    if (following === 0) return 0.5 // Neutral score

    const ratio = followers / following

    // Ideal ratio is between 0.1 and 10
    // Too low = following too many (spam)
    // Too high = might not follow back
    if (ratio < 0.05) return 0.2 // Following way too many
    if (ratio < 0.1) return 0.5
    if (ratio < 0.5) return 0.7
    if (ratio < 2) return 1.0 // Best range (0.5-2)
    if (ratio < 5) return 0.8
    if (ratio < 20) return 0.6
    return 0.4 // Very high ratio, might not follow back
  }

  /**
   * Extract topics from character for relevance matching
   */
  private extractTopicsFromCharacter(): string[] {
    const topics: string[] = []

    // Extract from bio
    if (this.character.bio) {
      // Simple keyword extraction (could be enhanced with NLP)
      const bioText = Array.isArray(this.character.bio)
        ? this.character.bio.join(" ")
        : String(this.character.bio)
      const words = bioText.toLowerCase().split(/\W+/)
      const significantWords = words.filter((w: string) => w.length > 4)
      topics.push(...significantWords.slice(0, 10))
    }

    // Extract from topics array if available
    if (this.character.topics && Array.isArray(this.character.topics)) {
      topics.push(...this.character.topics.map((t: string) => t.toLowerCase()))
    }

    // Extract from style array if available
    if (this.character.style) {
      const styleArrays = [
        ...(this.character.style.all || []),
        ...(this.character.style.post || []),
      ]
      const styleKeywords = styleArrays
        .flatMap((s: string) => s.toLowerCase().split(/\W+/))
        .filter((w: string) => w.length > 4)
      topics.push(...styleKeywords.slice(0, 5))
    }

    return [...new Set(topics)] // Deduplicate
  }

  /**
   * Deduplicate candidates by userId, keeping highest score
   */
  private deduplicateCandidates(candidates: ScoredCandidate[]): ScoredCandidate[] {
    const uniqueMap = new Map<string, ScoredCandidate>()

    for (const candidate of candidates) {
      const existing = uniqueMap.get(candidate.userId)

      if (!existing || candidate.totalScore > existing.totalScore) {
        uniqueMap.set(candidate.userId, candidate)
      }
    }

    return Array.from(uniqueMap.values())
  }

  /**
   * Get set of user IDs that already exist in follow_activity or follow_candidates
   * Used to pre-filter BEFORE fetching profiles from Twitter API
   */
  private async getExistingUserIds(userIds: string[]): Promise<Set<string>> {
    if (userIds.length === 0) return new Set()

    const existingUserIds = new Set<string>()

    // Check follow_activity table for existing follows
    const existingFollows = await db
      .select({ targetUserId: followActivityTable.targetUserId })
      .from(followActivityTable)
      .where(
        and(
          eq(followActivityTable.agentId, this.agentId),
          inArray(followActivityTable.targetUserId, userIds),
          inArray(followActivityTable.status, ["queued", "followed", "unfollowed", "skipped"]),
        ),
      )

    for (const follow of existingFollows) {
      existingUserIds.add(follow.targetUserId)
    }

    // Check follow_candidates table for pending/existing candidates
    const existingCandidates = await db
      .select({ targetUserId: followCandidatesTable.targetUserId })
      .from(followCandidatesTable)
      .where(
        and(
          eq(followCandidatesTable.agentId, this.agentId),
          inArray(followCandidatesTable.targetUserId, userIds),
          inArray(followCandidatesTable.status, ["pending", "followed", "skipped"]),
        ),
      )

    for (const candidate of existingCandidates) {
      existingUserIds.add(candidate.targetUserId)
    }

    return existingUserIds
  }

  /**
   * Filter out users we're already following or have attempted
   */
  private async filterExistingFollows(candidates: ScoredCandidate[]): Promise<ScoredCandidate[]> {
    if (candidates.length === 0) return []

    const userIds = candidates.map((c) => c.userId)
    const existingUserIds = await this.getExistingUserIds(userIds)

    // Filter out existing
    const filtered = candidates.filter((c) => !existingUserIds.has(c.userId))

    logger.info(
      `[FollowDiscovery] Filtered out ${existingUserIds.size} existing follows/candidates`,
    )

    return filtered
  }

  /**
   * Store candidates in database
   */
  private async storeCandidates(candidates: ScoredCandidate[]): Promise<number> {
    if (candidates.length === 0) return 0

    try {
      // Calculate expiration (7 days from now)
      const expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + 7)

      // Prepare records for insertion
      const records = candidates.map((candidate) => ({
        agentId: this.agentId,
        targetUserId: candidate.userId,
        targetUsername: candidate.username,
        targetName: candidate.name,
        targetBio: candidate.bio,
        targetProfileImageUrl: candidate.profileImageUrl,
        followerCount: candidate.followerCount,
        followingCount: candidate.followingCount,
        tweetCount: candidate.tweetCount,
        isVerified: candidate.isVerified,
        accountCreatedAt: candidate.accountCreatedAt,
        relevanceScore: candidate.relevanceScore,
        activityScore: candidate.activityScore,
        healthScore: candidate.healthScore,
        engagementScore: candidate.engagementScore,
        totalScore: candidate.totalScore,
        discoveryMethod: candidate.discoveryMethod,
        discoveredFrom: candidate.discoveredFrom,
        discoveryContext: candidate.discoveryContext,
        status: "pending" as const,
        expiresAt,
      }))

      // Insert in batches of 50
      let insertedCount = 0
      for (let i = 0; i < records.length; i += 50) {
        const batch = records.slice(i, i + 50)
        await db.insert(followCandidatesTable).values(batch)
        insertedCount += batch.length
      }

      logger.info(`[FollowDiscovery] Stored ${insertedCount} candidates in database`)

      return insertedCount
    } catch (error) {
      logger.error(`[FollowDiscovery] Error storing candidates:`, error)
      throw error
    }
  }

  /**
   * Clean up expired candidates
   */
  async cleanupExpiredCandidates(): Promise<number> {
    try {
      const result = await db
        .delete(followCandidatesTable)
        .where(
          and(
            eq(followCandidatesTable.agentId, this.agentId),
            lt(followCandidatesTable.expiresAt, new Date()),
            eq(followCandidatesTable.status, "pending"),
          ),
        )

      logger.info(`[FollowDiscovery] Cleaned up expired candidates`)

      return 0 // Drizzle doesn't return affected rows for delete
    } catch (error) {
      logger.error(`[FollowDiscovery] Error cleaning up expired candidates:`, error)
      return 0
    }
  }
}
