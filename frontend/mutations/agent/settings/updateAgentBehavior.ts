"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import { db, agentsTable, eq, agentSettingsTable } from "@squib/db"
import z from "zod"

export default async function updateAgentBehavior(
  agentId: string,
  behavior: z.infer<typeof agentBehaviorSchema>
) {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find((agent) => agent.id === agentId)
    if (!agent) {
      return { error: "Agent not found" }
    }

    const validatedBehavior = agentBehaviorSchema.safeParse(behavior)
    if (!validatedBehavior.success) {
      return { error: "Invalid behavior" }
    }

    await db
      .update(agentSettingsTable)
      .set({
        settings: {
          // @ts-ignore
          ...agent.settings,
          POST_BEHAVIOR: validatedBehavior.data.postBehavior,
          REPLY_BEHAVIOR: validatedBehavior.data.replyBehavior,
          REPOST_BEHAVIOR: validatedBehavior.data.repostBehavior,
          LIKE_BEHAVIOR: validatedBehavior.data.likeBehavior,
          QUOTE_BEHAVIOR: validatedBehavior.data.quoteBehavior,
          MAX_POSTS_PER_DAY: validatedBehavior.data.maxPostsPerDay,
          MAX_REPLIES_PER_DAY: validatedBehavior.data.maxRepliesPerDay,
          MAX_REPOSTS_PER_DAY: validatedBehavior.data.maxRepostsPerDay,
          MAX_LIKES_PER_DAY: validatedBehavior.data.maxLikesPerDay,
          MAX_QUOTES_PER_DAY: validatedBehavior.data.maxQuotesPerDay,
        },
      })
      .where(eq(agentsTable.id, agentId))
    return { error: null }
  } catch (error) {
    return { error: "Could not update agent behavior" }
  }
}
