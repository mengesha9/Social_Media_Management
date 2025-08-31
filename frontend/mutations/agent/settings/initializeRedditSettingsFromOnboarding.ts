"use server"

import { db, eq, agentSettingsTable, onboardingTable, type RedditAgentSettings } from "@squib/db"
import logger from "@squib/logger"

/**
 * Initialize Reddit agent settings from onboarding data
 * This is called after the agent training completes to transfer
 * the Reddit-specific settings from onboarding to agent settings
 */
export async function initializeRedditSettingsFromOnboarding(agentId: string) {
  try {
    // First, find the onboarding data for this agent
    const onboarding = await db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.agentId, agentId),
    })

    if (!onboarding) {
      logger.warn("No onboarding data found for Reddit agent", { agentId })
      return { error: null }
    }

    // Parse Reddit settings from additionalReferencesInfo
    let redditSettings = {
      targetSubreddits: ["AskReddit", "technology", "programming"], // defaults
      sortBy: "hot" as const,
      avoidNSFW: true,
      engagementLevel: "medium" as const,
      postsMode: "approval" as const,  // Default to approval mode
      postsMaxPerWeek: 7,
      commentsMode: "approval" as const,  // Default to approval mode
      commentsMaxPerWeek: 21,
      upvotesEnabled: true,
    }

    if (onboarding.additionalReferencesInfo) {
      try {
        const parsed = JSON.parse(onboarding.additionalReferencesInfo)
        // Check if we have Reddit settings in the parsed data
        if (parsed.targetSubreddits || parsed.sortBy) {
          redditSettings = {
            targetSubreddits: parsed.targetSubreddits || redditSettings.targetSubreddits,
            sortBy: parsed.sortBy || redditSettings.sortBy,
            avoidNSFW: parsed.avoidNSFW ?? redditSettings.avoidNSFW,
            engagementLevel: parsed.engagementLevel || redditSettings.engagementLevel,
            postsMode: parsed.postsMode || "approval",
            postsMaxPerWeek: parsed.postsMaxPerWeek || redditSettings.postsMaxPerWeek,
            commentsMode: parsed.commentsMode || "approval",
            commentsMaxPerWeek: parsed.commentsMaxPerWeek || redditSettings.commentsMaxPerWeek,
            upvotesEnabled: parsed.upvotesEnabled ?? redditSettings.upvotesEnabled,
          }
          
          logger.info("Parsed Reddit settings from onboarding", {
            agentId,
            parsedSettings: redditSettings
          })
        }
      } catch (e) {
        logger.error("Failed to parse Reddit settings from onboarding", { 
          agentId, 
          error: e instanceof Error ? e.message : String(e) 
        })
      }
    }

    // Get existing agent settings
    const existingSettings = await db.query.agentSettingsTable.findFirst({
      where: eq(agentSettingsTable.agentId, agentId),
    })

    if (!existingSettings) {
      logger.error("No agent settings found for Reddit agent", { agentId })
      return { error: "Agent settings not found" }
    }

    // Map engagement settings to behavior settings
    const behaviorMap = {
      low: { posts: 3, comments: 10, upvotes: 50 },
      medium: { posts: 7, comments: 21, upvotes: 100 },
      high: { posts: 14, comments: 50, upvotes: 200 },
    }

    const engagement = behaviorMap[redditSettings.engagementLevel]

    // Update the agent settings with Reddit-specific configuration
    const updatedSettings: RedditAgentSettings = {
      client: "reddit",
      postBehavior: redditSettings.postsMode === "approval" ? "approval" : redditSettings.postsMode === "auto" ? "auto" : "disabled",
      commentBehavior: redditSettings.commentsMode === "approval" ? "approval" : redditSettings.commentsMode === "auto" ? "auto" : "disabled",
      upvoteBehavior: redditSettings.upvotesEnabled ? "auto" : "disabled",
      maxPostsPerWeek: redditSettings.postsMode === "approval" || redditSettings.postsMode === "auto" ? redditSettings.postsMaxPerWeek : 0,
      maxCommentsPerWeek: redditSettings.commentsMode === "approval" || redditSettings.commentsMode === "auto" ? redditSettings.commentsMaxPerWeek : 0,
      maxUpvotesPerWeek: redditSettings.upvotesEnabled ? engagement.upvotes : 0,
      targetSubreddits: redditSettings.targetSubreddits,
      karmaTargets: {
        beginner: ["AskReddit", "CasualConversation"],
        primary: redditSettings.targetSubreddits,
      },
      minKarmaToEngage: 10,
      avoidNSFW: redditSettings.avoidNSFW,
      engagementLevel: redditSettings.engagementLevel,
      // Add any additional fields from research
      sortBy: redditSettings.sortBy,
      preferredSort: redditSettings.sortBy,
      communityUpvoteEnabled: redditSettings.upvotesEnabled,
      communityEngagementRate: engagement.posts / 21, // Convert to rate
      communityDelayMinMinutes: 2,
      communityDelayMaxMinutes: 15,
    } as RedditAgentSettings

    // Update the agent settings
    await db
      .update(agentSettingsTable)
      .set({
        settings: updatedSettings,
      })
      .where(eq(agentSettingsTable.agentId, agentId))

    logger.info("Reddit agent settings initialized from onboarding", {
      agentId,
      targetSubreddits: updatedSettings.targetSubreddits,
      engagementLevel: redditSettings.engagementLevel,
    })

    return { error: null }
  } catch (error) {
    logger.error("Failed to initialize Reddit settings from onboarding", {
      agentId,
      error: error instanceof Error ? error.message : String(error),
    })
    return { error: "Failed to initialize settings" }
  }
}