"use server"

import { db, elizaAgentTable } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { agentSettingsSchema } from "@/schemas/analytics/agent-behavior-schema"

export const updateAgentBehaviorLimits = async (
  agentId: string,
  settings: z.infer<typeof agentSettingsSchema>
) => {
  try {
    console.log("settings", settings)
    const parsed = agentSettingsSchema.safeParse(settings)
    if (!parsed.success) {
      return { data: null, error: "Invalid settings" }
    }
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return { data: null, error: "Error fetching user info" }
    }
    // check if user owns agent
    if (!data.agents.some((agent) => agent.id === agentId)) {
      return { data: null, error: "You do not own this agent" }
    }

    const existingAgent = await db.query.elizaAgentTable.findFirst({
      where: eq(elizaAgentTable.id, agentId),
    })

    if (!existingAgent) {
      return { data: null, error: "Agent not found" }
    }

    await db
      .update(elizaAgentTable)
      .set({
        settings: {
          ...existingAgent.settings,

          QUOTE_BEHAVIOR: settings.quoteBehavior,
          POST_BEHAVIOR: settings.postBehavior,
          LIKE_BEHAVIOR: settings.likeBehavior,
          REPOST_BEHAVIOR: settings.repostBehavior,
          REPLY_BEHAVIOR: settings.replyBehavior,

          MAX_LIKES_PER_DAY: settings.maxLikeFrequency,
          MAX_POSTS_PER_DAY: settings.maxPostFrequency,
          MAX_REPOSTS_PER_DAY: settings.maxRepostFrequency,
          MAX_REPLIES_PER_DAY: settings.maxReplyFrequency,
          MAX_QUOTES_PER_DAY: settings.maxQuoteFrequency,
        },
      })
      .where(eq(elizaAgentTable.id, agentId))
    return { data: true, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Error updating agent behavior limits" }
  }
}
