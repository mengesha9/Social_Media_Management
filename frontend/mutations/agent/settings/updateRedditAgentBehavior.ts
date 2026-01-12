"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createServerTRPCClient } from "@/lib/trpc/server"
import { redditAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import { checkAgentAccess } from "@/utils/checkAgentAccess"
import {
  agentSettingsTable,
  agentsTable,
  bucketToUsersTable,
  db,
  eq,
  InferSelectModel,
} from "@squib/db"
import logger from "@squib/logger"
import { z } from "zod"

type UpdateRedditAgentBehaviorInput = z.infer<typeof redditAgentBehaviorSchema>

export default async function updateRedditAgentBehavior(
  agentId: string,
  input: UpdateRedditAgentBehaviorInput,
) {
  try {
    const { data: user, error } = await getUserInfo({ withAgents: true, withAgencyRole: true })
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const { hasAccess, error: accessError } = await checkAgentAccess(agentId, user.id, "write")
    if (!hasAccess) {
      return { error: accessError || "Access denied" }
    }

    const agent = user.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )
    if (!agent) {
      return { error: "Agent not found" }
    }

    // Agency permission validation
    if (agent.agencyBucketId) {
      const userRole = user.agencyRole?.role

      // Users without an agency role cannot modify agency agents
      if (!userRole) {
        return { error: "You do not have permission to modify this agent's settings" }
      }

      // Viewers cannot modify settings
      if (userRole === "viewer") {
        return { error: "Viewers do not have permission to modify agent settings" }
      }

      // Admins and members must be in the agent's bucket (owners can modify any)
      if (userRole !== "owner") {
        const userBucketMemberships = await db.query.bucketToUsersTable.findMany({
          where: eq(bucketToUsersTable.userId, user.id),
          columns: { bucketId: true },
        })

        const isUserInBucket = userBucketMemberships.some(
          (membership) => membership.bucketId === agent.agencyBucketId,
        )

        if (!isUserInBucket) {
          return { error: "You must be a member of this bucket to modify this agent's settings" }
        }
      }
    }

    const settings = await db
      .select()
      .from(agentSettingsTable)
      .where(eq(agentSettingsTable.agentId, agentId))
      .limit(1)

    if (!settings[0]) {
      return { error: "Agent settings not found" }
    }

    const currentSettings = settings[0].settings as any

    const updatedSettings = {
      ...currentSettings,
      // Behavior settings with daily and weekly limits
      postBehavior: input.postBehavior ?? currentSettings.postBehavior,
      maxPostsPerDay: input.maxPostsPerDay ?? currentSettings.maxPostsPerDay,
      maxPostsPerWeek: input.maxPostsPerWeek ?? currentSettings.maxPostsPerWeek,
      commentBehavior: input.commentBehavior ?? currentSettings.commentBehavior,
      maxCommentsPerDay: input.maxCommentsPerDay ?? currentSettings.maxCommentsPerDay,
      maxCommentsPerWeek: input.maxCommentsPerWeek ?? currentSettings.maxCommentsPerWeek,
      upvoteBehavior: input.upvoteBehavior ?? currentSettings.upvoteBehavior,
      maxUpvotesPerDay: input.maxUpvotesPerDay ?? currentSettings.maxUpvotesPerDay,
      maxUpvotesPerWeek: input.maxUpvotesPerWeek ?? currentSettings.maxUpvotesPerWeek,

      // Discovery settings
      targetSubreddits: (input as any).targetSubreddits ?? currentSettings.targetSubreddits,
      preferredSort: (input as any).preferredSort ?? currentSettings.preferredSort,
      avoidNSFW: (input as any).avoidNSFW ?? currentSettings.avoidNSFW,
      engagementLevel: (input as any).engagementLevel ?? currentSettings.engagementLevel,
      minKarmaToEngage: (input as any).minKarmaToEngage ?? currentSettings.minKarmaToEngage,

      // Community settings
      communityUpvoteEnabled:
        input.communityUpvoteEnabled ?? currentSettings.communityUpvoteEnabled,
      communityEngagementRate:
        input.communityEngagementRate ?? currentSettings.communityEngagementRate,
      communityDelayMinMinutes:
        input.communityDelayMinMinutes ?? currentSettings.communityDelayMinMinutes,
      communityDelayMaxMinutes:
        input.communityDelayMaxMinutes ?? currentSettings.communityDelayMaxMinutes,

      // Auto-reply frequency settings
      replyRate: input.replyRate ?? currentSettings.replyRate,
      minConfidence: input.minConfidence ?? currentSettings.minConfidence,
      dailyReplyCap: input.dailyReplyCap ?? currentSettings.dailyReplyCap,

      // Article discovery settings
      articleDiscoveryEnabled:
        input.articleDiscoveryEnabled ?? currentSettings.articleDiscoveryEnabled,
      articleDiscoverySearchTerms:
        input.articleDiscoverySearchTerms ?? currentSettings.articleDiscoverySearchTerms,
      articleDiscoveryMinHours:
        input.articleDiscoveryMinHours ?? currentSettings.articleDiscoveryMinHours,
      articleDiscoveryMaxHours:
        input.articleDiscoveryMaxHours ?? currentSettings.articleDiscoveryMaxHours,
      articleDiscoveryOnlyMode:
        input.articleDiscoveryOnlyMode ?? currentSettings.articleDiscoveryOnlyMode,
      articleDiscoveryRatio: input.articleDiscoveryRatio ?? currentSettings.articleDiscoveryRatio,
    }

    const trpc = await createServerTRPCClient()
    await trpc.agentSettings.updateSettings.mutate({
      agentId,
      settingsType: "reddit",
      settings: updatedSettings,
      restartPreference: "later",
    })

    return { success: true }
  } catch (error: any) {
    logger.error("Error updating Reddit agent behavior", {
      agentId,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    return { error: error.message || "Failed to update Reddit agent behavior" }
  }
}
