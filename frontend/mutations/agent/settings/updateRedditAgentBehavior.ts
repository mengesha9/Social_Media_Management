"use server"

import { createClient } from "@/lib/supabase/server"
import { redditAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import { agentSettingsTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import { z } from "zod"

type UpdateRedditAgentBehaviorInput = z.infer<typeof redditAgentBehaviorSchema>

export default async function updateRedditAgentBehavior(
  agentId: string,
  input: UpdateRedditAgentBehaviorInput,
) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: "Unauthorized" }
  }

  try {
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
    }

    await db
      .update(agentSettingsTable)
      .set({
        settings: updatedSettings,
      })
      .where(eq(agentSettingsTable.agentId, agentId))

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
