import {
  actionsTable,
  agentSettingsTable,
  agentsTable,
  and,
  communityEngagementsTable,
  communityPostsTable,
  db,
  desc,
  eq,
  inArray,
  LinkedInAction,
  LinkedinAgentSettings,
  LinkedInCredentials,
  LinkedInLikeData,
  lt,
  not,
  onboardingTable,
  sql,
  TwitterAgentSettings,
  TwitterCredentialsOAuth,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import {
  buildRelevanceProfileFromAgent,
  evaluateCandidateRelevance,
} from "../engagement/relevanceGate"
import { agentManager } from "../index"
import getAgentById from "../utils/getAgentById"

export class CommunityEngagementService {
  /**
   * Discovers new posts from pro users and stores them for community engagement
   */
  async discoverCommunityPosts(platform: "twitter" | "linkedin"): Promise<void> {
    logger.info(`🔍 Discovering ${platform} posts for community engagement...`)

    try {
      // Get all active agents from pro users with credentials
      const proAgents = await db
        .select({
          agentId: agentsTable.id,
          userId: agentsTable.userId,
          client: agentsTable.client,
          status: agentsTable.status,
          plan: usersTable.plan,
          agentLimit: usersTable.agentLimit,
        })
        .from(agentsTable)
        .innerJoin(usersTable, eq(agentsTable.userId, usersTable.id))
        .where(and(eq(agentsTable.client, platform), eq(agentsTable.status, "running")))
        .then((agents) =>
          // Filter for pro users or trial users with agentLimit === 10
          agents.filter(
            (agent) => agent.plan === "pro" || (agent.plan === "trial" && agent.agentLimit === 10),
          ),
        )

      logger.info(`Found ${proAgents.length} pro agents on ${platform}`)

      // Get recent posts from actions table for these agents
      const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours

      for (const agent of proAgents) {
        try {
          // Find posts created by this agent
          const recentPosts = await db
            .select()
            .from(actionsTable)
            .where(
              and(
                eq(actionsTable.agentId, agent.agentId),
                eq(actionsTable.type, "post"),
                eq(actionsTable.status, "approved"),
                sql`${actionsTable.createdAt} > NOW() - INTERVAL '24 hours'`,
              ),
            )
            .orderBy(desc(actionsTable.createdAt))
            .limit(10)

          logger.info(`Found ${recentPosts.length} recent posts for agent ${agent.agentId}`)

          for (const post of recentPosts) {
            // Extract post ID from action data
            const actionData = post.data as any

            // Platform post ID is stored differently for each platform:
            // Twitter: posted.tweetId
            // LinkedIn: posted.id
            const platformPostId =
              platform === "twitter"
                ? actionData?.posted?.tweetId ||
                  actionData?.tweet?.id ||
                  actionData?.successData?.id ||
                  actionData?.id
                : actionData?.posted?.id || actionData?.postId || actionData?.id

            if (!platformPostId) {
              logger.warn(`No platform ID found in post data:`, {
                agentId: agent.agentId,
                actionId: post.id,
                platform,
                dataKeys: Object.keys(actionData || {}),
                postedKeys: actionData?.posted ? Object.keys(actionData.posted) : [],
              })
              continue
            }

            // Check if post already exists in community posts
            const existingPost = await db
              .select()
              .from(communityPostsTable)
              .where(
                and(
                  eq(communityPostsTable.platform, platform),
                  eq(communityPostsTable.platformPostId, platformPostId),
                ),
              )
              .limit(1)

            if (existingPost.length === 0) {
              // Extract post content - it's stored in different places depending on the action state
              const postContent =
                actionData?.posted?.text ||
                actionData?.content?.text ||
                actionData?.tweet?.text ||
                actionData?.text ||
                ""

              logger.info(`Storing new community post:`, {
                platformPostId,
                agentId: agent.agentId,
                contentLength: postContent.length,
              })

              // Store the post for community engagement
              await db.insert(communityPostsTable).values({
                agentId: agent.agentId,
                userId: agent.userId!,
                platform,
                platformPostId,
                postContent,
                postCreatedAt: post.createdAt,
              })

              logger.info(
                `Stored new ${platform} post ${platformPostId} from agent ${agent.agentId}`,
              )
            }
          }
        } catch (error) {
          logger.error(`Error fetching posts for agent ${agent.agentId}:`, error)
        }
      }
    } catch (error) {
      logger.error(`Error discovering ${platform} community posts:`, error)
    }
  }

  /**
   * Schedules community engagement for eligible agents
   */
  async scheduleEngagements(platform: "twitter" | "linkedin"): Promise<void> {
    logger.info(`📅 Scheduling ${platform} community engagements...`)

    try {
      // Get all pro agents with community engagement enabled
      const eligibleAgents = await db
        .select({
          agentId: agentsTable.id,
          userId: agentsTable.userId,
          settings: agentSettingsTable.settings,
          plan: usersTable.plan,
          agentLimit: usersTable.agentLimit,
        })
        .from(agentsTable)
        .innerJoin(agentSettingsTable, eq(agentsTable.id, agentSettingsTable.agentId))
        .innerJoin(usersTable, eq(agentsTable.userId, usersTable.id))
        .where(and(eq(agentsTable.client, platform), eq(agentsTable.status, "running")))
        .then((agents) =>
          // Filter for pro users or trial users with agentLimit === 10
          agents.filter(
            (agent) => agent.plan === "pro" || (agent.plan === "trial" && agent.agentLimit === 10),
          ),
        )

      // Filter agents with community engagement enabled - optimized
      const engagingAgents = eligibleAgents.filter((agent) => {
        const settings = agent.settings as any
        return settings.communityLikeEnabled === true
      })

      // Log details only if we have eligible agents but none are engaged
      if (eligibleAgents.length > 0 && engagingAgents.length === 0) {
        logger.info(
          `No agents have community engagement enabled out of ${eligibleAgents.length} eligible agents`,
        )
      }

      logger.info(
        `Found ${engagingAgents.length} agents with community engagement enabled out of ${eligibleAgents.length} eligible agents`,
      )

      for (const agent of engagingAgents) {
        await this.scheduleAgentEngagements(agent.agentId, agent.userId!, platform, agent.settings)
      }
    } catch (error) {
      logger.error(`Error scheduling ${platform} engagements:`, error)
    }
  }

  /**
   * Schedules engagements for a specific agent
   */
  private async scheduleAgentEngagements(
    agentId: string,
    userId: string,
    platform: "twitter" | "linkedin",
    settings: any,
  ): Promise<void> {
    const agentSettings = settings as TwitterAgentSettings | LinkedinAgentSettings
    const engagementRate = agentSettings.communityEngagementRate || 0.3
    const minDelay = agentSettings.communityDelayMinMinutes || (platform === "twitter" ? 1 : 2)
    const maxDelay = agentSettings.communityDelayMaxMinutes || (platform === "twitter" ? 10 : 15)

    const agentRecord = await getAgentById(agentId)
    if (!agentRecord) {
      logger.warn(`[RelevanceGate][Community] Unable to load agent for relevance gating`, {
        agentId,
        platform,
      })
      return
    }

    const credentialsData = agentRecord.credentials?.data as Record<string, any> | undefined
    const relevanceProfile = buildRelevanceProfileFromAgent(agentRecord, {
      platformOverride: platform,
      accountHandles: {
        twitter: platform === "twitter" ? (credentialsData?.username ?? null) : null,
        linkedin: platform === "linkedin" ? (credentialsData?.name ?? null) : null,
      },
    })

    logger.info("[RelevanceGate][Community] Relevance profile prepared for community scheduling", {
      agentId,
      platform,
      minThemeMatches: relevanceProfile.minThemeMatches,
      minKeywordHits: relevanceProfile.minKeywordHits,
    })

    // Get recent community posts from all agents (except own posts)
    const recentPosts = await db
      .select()
      .from(communityPostsTable)
      .where(
        and(
          eq(communityPostsTable.platform, platform),
          not(eq(communityPostsTable.agentId, agentId)), // Not own posts - agents can engage with other agents from same company
          // Posts from last 24 hours
          sql`${communityPostsTable.postCreatedAt} > NOW() - INTERVAL '24 hours'`,
        ),
      )
      .orderBy(desc(communityPostsTable.postCreatedAt))
      .limit(100)

    logger.info(
      `Found ${recentPosts.length} recent community posts for agent ${agentId} to potentially engage with`,
    )

    // Check which posts this agent has already engaged with
    const existingEngagements =
      recentPosts.length > 0
        ? await db
            .select({ postId: communityEngagementsTable.postId })
            .from(communityEngagementsTable)
            .where(
              and(
                eq(communityEngagementsTable.engagingAgentId, agentId),
                inArray(
                  communityEngagementsTable.postId,
                  recentPosts.map((p) => p.id),
                ),
              ),
            )
        : []

    const engagedPostIds = new Set(existingEngagements.map((e) => e.postId))
    const unengagedPosts = recentPosts.filter((p) => !engagedPostIds.has(p.id))

    let languageFilteredPosts = unengagedPosts
    if (platform === "twitter") {
      const allowedLanguages = (agentSettings as TwitterAgentSettings).allowedLanguages
      if (allowedLanguages) {
        languageFilteredPosts = unengagedPosts.filter((post) => {
          if (!post.postContent) return true

          const content = post.postContent
          const cleanText = content
            .replace(/@\w+/g, "")
            .replace(/https?:\/\/[^\s]+/g, "")
            .replace(/#\w+/g, "")
            .trim()

          if (cleanText.length < 10) return true

          const nonLatinScripts =
            /[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff\u0400-\u04ff\u0590-\u05ff\u0600-\u06ff\u0e00-\u0e7f\u1100-\u11ff\uac00-\ud7af]/
          if (nonLatinScripts.test(cleanText)) {
            return false
          }

          if (allowedLanguages.includes("en")) {
            const commonEnglishWords =
              /\b(the|and|is|are|was|were|this|that|with|from|have|has|had)\b/i
            if (commonEnglishWords.test(cleanText)) {
              return true
            }
          }

          return true
        })

        if (languageFilteredPosts.length < unengagedPosts.length) {
          logger.info(
            `Filtered ${unengagedPosts.length - languageFilteredPosts.length} community posts by language (allowed: ${allowedLanguages.join(", ")})`,
          )
        }
      }
    }

    const relevanceRejectionSummary: Record<string, number> = {}
    const relevanceFilteredPosts = languageFilteredPosts.filter((post) => {
      const evaluation = evaluateCandidateRelevance({
        text: post.postContent || "",
        profile: relevanceProfile,
        metadata: {
          platform,
          postId: post.id,
          authorHandle: post.platformPostId,
          source: "community-post",
        },
      })

      if (!evaluation.allowed) {
        relevanceRejectionSummary[evaluation.reason] =
          (relevanceRejectionSummary[evaluation.reason] || 0) + 1
        logger.debug("[RelevanceGate][Community] Skipping community post due to relevance gate", {
          postId: post.id,
          platformPostId: post.platformPostId,
          reason: evaluation.reason,
          matchedThemes: evaluation.matchedThemes,
        })
        return false
      }

      logger.debug("[RelevanceGate][Community] Community post passed relevance gate", {
        postId: post.id,
        platformPostId: post.platformPostId,
        matchedThemes: evaluation.matchedThemes,
      })

      return true
    })

    if (relevanceFilteredPosts.length === 0) {
      logger.info("[RelevanceGate][Community] No posts passed relevance filter", {
        agentId,
        platform,
        totalCandidates: languageFilteredPosts.length,
        rejectionSummary: relevanceRejectionSummary,
      })
      return
    }

    logger.info("[RelevanceGate][Community] Relevance filter summary", {
      agentId,
      platform,
      totalCandidates: languageFilteredPosts.length,
      accepted: relevanceFilteredPosts.length,
      rejectionSummary: relevanceRejectionSummary,
    })

    // Randomly select posts to engage with based on engagement rate
    let postsToEngage = relevanceFilteredPosts.filter(() => Math.random() < engagementRate)

    if (
      postsToEngage.length === 0 &&
      relevanceFilteredPosts.length > 0 &&
      relevanceFilteredPosts.length <= 3
    ) {
      const randomIndex = Math.floor(Math.random() * relevanceFilteredPosts.length)
      postsToEngage = [relevanceFilteredPosts[randomIndex]]
      logger.info(`Ensuring minimum engagement for agent ${agentId} with limited posts available`)
    }

    logger.info(
      `Agent ${agentId} will engage with ${postsToEngage.length} out of ${relevanceFilteredPosts.length} posts (engagement rate: ${(engagementRate * 100).toFixed(0)}%)`,
    )

    // Schedule engagements with random delays
    for (const post of postsToEngage) {
      const delayMinutes = Math.floor(Math.random() * (maxDelay - minDelay + 1)) + minDelay
      const scheduledFor = new Date(Date.now() + delayMinutes * 60 * 1000)

      try {
        await db.insert(communityEngagementsTable).values({
          postId: post.id,
          engagingAgentId: agentId,
          engagementType: "like",
          scheduled: true,
          scheduledFor,
          completed: false,
        })

        logger.info(
          `Scheduled like for post ${post.id} by agent ${agentId} at ${scheduledFor.toISOString()}`,
        )
      } catch (error) {
        // Ignore duplicate key errors (engagement already exists)
        if (error instanceof Error && error.message.includes("duplicate")) {
          continue
        }
        throw error
      }
    }
  }

  /**
   * Executes scheduled engagements that are due
   */
  async executeScheduledEngagements(platform: "twitter" | "linkedin"): Promise<void> {
    logger.info(`⚡ Executing scheduled ${platform} engagements...`)

    try {
      // Get engagements that are scheduled and due
      const dueEngagements = await db
        .select({
          engagement: communityEngagementsTable,
          post: communityPostsTable,
          agent: agentsTable,
        })
        .from(communityEngagementsTable)
        .innerJoin(
          communityPostsTable,
          eq(communityEngagementsTable.postId, communityPostsTable.id),
        )
        .innerJoin(agentsTable, eq(communityEngagementsTable.engagingAgentId, agentsTable.id))
        .where(
          and(
            eq(communityEngagementsTable.scheduled, true),
            eq(communityEngagementsTable.completed, false),
            eq(communityPostsTable.platform, platform),
            lt(communityEngagementsTable.scheduledFor, new Date()),
          ),
        )
        .limit(50) // Process in batches

      logger.info(`Found ${dueEngagements.length} engagements to execute`)

      for (const { engagement, post, agent } of dueEngagements) {
        try {
          // For community engagement, we create an auto-approved action
          // This follows the same pattern as the interaction client but with immediate approval

          if (platform === "twitter") {
            const postAuthorAgent = await getAgentById(post.agentId)
            if (!postAuthorAgent) {
              logger.warn(
                `Could not find agent ${post.agentId} for community engagement like - skipping`,
              )
              continue
            }

            const postAuthorCredentials = postAuthorAgent.credentials?.data as
              | TwitterCredentialsOAuth
              | undefined

            if (!postAuthorCredentials) {
              logger.warn(
                `Agent ${post.agentId} has no credentials data - skipping community engagement like`,
              )
              continue
            }

            const postAuthorUsername = postAuthorCredentials.username || "unknown"

            if (postAuthorUsername === "unknown") {
              logger.warn(
                `Agent ${post.agentId} credentials missing username field - using fallback`,
                {
                  credentialsKeys: Object.keys(postAuthorCredentials),
                  hasOauthData: "oauthData" in postAuthorCredentials,
                },
              )
            }

            // Create the Twitter action data structure
            const actionData = {
              client: "twitter" as const,
              type: "like" as const,
              likedTweet: {
                id: post.platformPostId,
                text: post.postContent || "",
                username: postAuthorUsername,
                userId: post.agentId,
                hashtags: [],
                mentions: [],
                photos: [],
                videos: [],
                urls: [],
                thread: [],
              },
              isCommunityEngagement: true, // Mark as community engagement
            }

            // Check if agent is running, if not try to start it
            const runtime = await this.ensureAgentRunning(agent.id)
            if (!runtime) {
              logger.warn(`Could not start agent ${agent.id} for community engagement`)
              continue
            }

            // Create the action as auto-approved
            const [action] = await db
              .insert(actionsTable)
              .values({
                agentId: agent.id,
                client: platform,
                type: "like",
                status: "approved", // Auto-approved for community engagement
                data: actionData as any,
              })
              .returning()

            // Now approve the action which will trigger the actual like
            await runtime.approveAction(action)

            logger.info(
              `🎯 Community engagement: Agent ${agent.id} liked tweet ${post.platformPostId}`,
            )
          } else if (platform === "linkedin") {
            const postAuthorAgent = await getAgentById(post.agentId)
            if (!postAuthorAgent) {
              logger.warn(
                `Could not find agent ${post.agentId} for community engagement like - skipping`,
              )
              continue
            }

            const postAuthorCredentials = postAuthorAgent.credentials?.data as
              | LinkedInCredentials
              | undefined

            if (!postAuthorCredentials) {
              logger.warn(
                `Agent ${post.agentId} has no credentials data - skipping community engagement like`,
              )
              continue
            }

            const postAuthorName = postAuthorCredentials.name || "Community User"

            let postAuthorTitle = ""
            try {
              const onboarding = await db.query.onboardingTable.findFirst({
                where: eq(onboardingTable.agentId, post.agentId),
                orderBy: desc(onboardingTable.createdAt),
              })

              if (onboarding?.professionalTitle) {
                postAuthorTitle = onboarding.professionalTitle
              }
            } catch (error) {
              logger.warn(
                `Could not fetch onboarding data for agent ${post.agentId} to get professional title`,
                { error },
              )
            }

            if (!postAuthorName || postAuthorName === "Community User") {
              logger.warn(`Agent ${post.agentId} credentials missing name field - using fallback`, {
                credentialsKeys: Object.keys(postAuthorCredentials),
                hasLinkedinId: !!postAuthorCredentials.linkedinId,
              })
            }

            // Create the LinkedIn action data structure with proper typing
            const likeData: LinkedInLikeData = {
              type: "like" as const,
              postId: post.platformPostId,
              post: {
                id: post.platformPostId,
                content: post.postContent || "",
                authorId: post.agentId,
                authorName: postAuthorName,
                authorTitle: postAuthorTitle,
                postedAt: post.createdAt,
              },
              reasoning: "Community engagement like",
              isCommunityEngagement: true, // Mark as community engagement
            }

            const actionData: LinkedInAction = {
              client: "linkedin" as const,
              ...likeData,
            }

            // Check if agent is running, if not try to start it
            const runtime = await this.ensureAgentRunning(agent.id)
            if (!runtime) {
              logger.warn(`Could not start agent ${agent.id} for community engagement`)
              continue
            }

            // Create the action as auto-approved
            const [action] = await db
              .insert(actionsTable)
              .values({
                agentId: agent.id,
                client: platform,
                type: "like",
                status: "approved", // Auto-approved for community engagement
                data: actionData as any,
              })
              .returning()

            // Now approve the action which will trigger the actual like
            await runtime.approveAction(action)

            logger.info(
              `🎯 Community engagement: Agent ${agent.id} liked LinkedIn post ${post.platformPostId}`,
            )
          }

          // Mark engagement as completed
          await db
            .update(communityEngagementsTable)
            .set({
              completed: true,
              completedAt: new Date(),
            })
            .where(eq(communityEngagementsTable.id, engagement.id))
        } catch (error) {
          logger.error(`Error executing engagement ${engagement.id}:`, error)

          // Mark error
          await db
            .update(communityEngagementsTable)
            .set({
              error: error instanceof Error ? error.message : "Unknown error",
            })
            .where(eq(communityEngagementsTable.id, engagement.id))
        }
      }
    } catch (error) {
      logger.error(`Error executing ${platform} engagements:`, error)
    }
  }

  /**
   * Ensure agent is running and return its runtime
   */
  private async ensureAgentRunning(agentId: string): Promise<any> {
    try {
      // Get the runtime from AgentManager
      let runtime = agentManager.getAgent(agentId)

      if (!runtime) {
        logger.info(`Agent ${agentId} not running, attempting to start for community engagement`)

        // Try to start the agent
        const startResult = await agentManager.startAgent(agentId)
        if (!startResult.success) {
          logger.error(
            `Failed to start agent ${agentId} for community engagement: ${startResult.error}`,
          )
          return null
        }

        // Get runtime again after starting
        runtime = agentManager.getAgent(agentId)
        if (!runtime) {
          logger.error(`Still no runtime after starting agent ${agentId}`)
          return null
        }

        logger.info(`Successfully started agent ${agentId} for community engagement`)
      }

      return runtime
    } catch (error) {
      logger.error(`Error ensuring agent ${agentId} is running:`, error)
      return null
    }
  }
}

// Singleton instance
export const communityEngagementService = new CommunityEngagementService()
