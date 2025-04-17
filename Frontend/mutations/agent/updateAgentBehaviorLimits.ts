"use server"

import { db, agentBehaviorLimitsTable } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { agentSettingsSchema } from "@/schemas/analytics/agent-behavior-schema"

export const updateAgentBehaviorLimits = async (
  agentId: string,
  settings: z.infer<typeof agentSettingsSchema>
) => {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return { data: null, error: "Error fetching user info" }
    }
    // check if user owns agent
    if (!data.agents.some((agent) => agent.id === agentId)) {
      return { data: null, error: "You do not own this agent" }
    }

    await db
      .update(agentBehaviorLimitsTable)
      .set({
        requiresLikeApproval: settings.requiresLikeApproval,
        requiresPostApproval: settings.requiresPostApproval,
        requiresRepostApproval: settings.requiresRepostApproval,
        requiresReplyApproval: settings.requiresReplyApproval,
        postFrequency: settings.postFrequency,
      })
      .where(eq(agentBehaviorLimitsTable.agentId, agentId))

    return { data: true, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Error updating agent behavior limits" }
  }
}
