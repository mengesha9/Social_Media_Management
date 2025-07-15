"use server"

import { GO_RESTART_AGENT_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { twitterAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import { db, eq, agentSettingsTable, agentsTable, TwitterAgentSettings } from "@squib/db"
import z from "zod"

export default async function updateTwitterAgentBehavior(
  agentId: string,
  behavior: z.infer<typeof twitterAgentBehaviorSchema>,
) {
  try {
    const { data: user, error } = await getUserInfo({ withAgents: true })
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find((agent) => agent.id === agentId)
    if (!agent) {
      return { error: "Agent not found" }
    }

    const agentSettings = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
      with: {
        settings: true,
      },
    })

    if (!agentSettings) {
      return { error: "Agent settings not found" }
    }

    const validatedBehavior = twitterAgentBehaviorSchema.safeParse(behavior)
    if (!validatedBehavior.success) {
      console.error(validatedBehavior.error)
      return { error: "Invalid behavior" }
    }

    await db
      .update(agentSettingsTable)
      .set({
        settings: {
          ...agentSettings.settings.settings,
          postBehavior: validatedBehavior.data.postBehavior,
          replyBehavior: validatedBehavior.data.replyBehavior,
          repostBehavior: validatedBehavior.data.repostBehavior,
          likeBehavior: validatedBehavior.data.likeBehavior,
          quoteBehavior: validatedBehavior.data.quoteBehavior,
          maxPostsPerWeek: validatedBehavior.data.maxPostsPerDay,
          maxRepliesPerWeek: validatedBehavior.data.maxRepliesPerDay,
          maxRepostsPerWeek: validatedBehavior.data.maxRepostsPerDay,
          maxLikesPerWeek: validatedBehavior.data.maxLikesPerDay,
          maxQuotesPerWeek: validatedBehavior.data.maxQuotesPerDay,
        } as TwitterAgentSettings,
      })
      .where(eq(agentSettingsTable.agentId, agentId))

    fetchWithAuthServer(GO_RESTART_AGENT_URL(agentId), {
      method: "POST",
    })
    return { error: null }
  } catch (error) {
    console.error(error)
    return { error: "Could not update agent behavior" }
  }
}
