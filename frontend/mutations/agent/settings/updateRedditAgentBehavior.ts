"use server"

import { agentSettingsTable, db, eq } from "@squib/db"
import { z } from "zod"
import { redditAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import { createClient } from "@/utils/supabase/server"

type UpdateRedditAgentBehaviorInput = z.infer<typeof redditAgentBehaviorSchema>

export default async function updateRedditAgentBehavior(
  agentId: string,
  input: UpdateRedditAgentBehaviorInput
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
      postBehavior: input.postBehavior,
      maxPostsPerWeek: input.maxPostsPerWeek,
      commentBehavior: input.commentBehavior,
      maxCommentsPerWeek: input.maxCommentsPerWeek,
      upvoteBehavior: input.upvoteBehavior,
      maxUpvotesPerWeek: input.maxUpvotesPerWeek,
      communityUpvoteEnabled: input.communityUpvoteEnabled,
      communityEngagementRate: input.communityEngagementRate,
      communityDelayMinMinutes: input.communityDelayMinMinutes,
      communityDelayMaxMinutes: input.communityDelayMaxMinutes,
    }

    await db
      .update(agentSettingsTable)
      .set({
        settings: updatedSettings,
        updatedAt: new Date(),
      })
      .where(eq(agentSettingsTable.agentId, agentId))

    return { success: true }
  } catch (error: any) {
    console.error("Error updating Reddit agent behavior:", error)
    return { error: error.message || "Failed to update Reddit agent behavior" }
  }
}