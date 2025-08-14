"use server"

import { GO_RESTART_AGENT_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServerResilient } from "@/lib/fetches/fetchWithAuthServerResilient"
import { withUpdateLock } from "@/lib/utils/updateLocks"
import { twitterAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import { db, eq, agentSettingsTable, agentsTable, TwitterAgentSettings, InferSelectModel } from "@squib/db"
import z from "zod"

export default async function updateTwitterAgentBehavior(
  agentId: string,
  behavior: z.infer<typeof twitterAgentBehaviorSchema>,
) {
  return withUpdateLock(`twitter-settings-${agentId}`, async () => {
    try {
    const { data: user, error } = await getUserInfo({ withAgents: true })
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)
    if (!agent) {
      return { error: "Agent not found" }
    }

    const agentSettings = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
      with: {
        settings: true,
      },
    }) as typeof agentsTable.$inferSelect & { settings: typeof agentSettingsTable.$inferSelect | null } | undefined

    if (!agentSettings || !agentSettings.settings) {
      return { error: "Agent settings not found" }
    }

    const validatedBehavior = twitterAgentBehaviorSchema.safeParse(behavior)
    if (!validatedBehavior.success) {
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
          maxPostsPerWeek: validatedBehavior.data.maxPostsPerWeek,
          maxRepliesPerWeek: validatedBehavior.data.maxRepliesPerWeek,
          maxRepostsPerWeek: validatedBehavior.data.maxRepostsPerWeek,
          maxLikesPerWeek: validatedBehavior.data.maxLikesPerWeek,
          maxQuotesPerWeek: validatedBehavior.data.maxQuotesPerWeek,
          // Community engagement settings (Pro feature)
          communityLikeEnabled: validatedBehavior.data.communityLikeEnabled,
          communityEngagementRate: validatedBehavior.data.communityEngagementRate,
          communityDelayMinMinutes: validatedBehavior.data.communityDelayMinMinutes,
          communityDelayMaxMinutes: validatedBehavior.data.communityDelayMaxMinutes,
        } as TwitterAgentSettings,
      })
      .where(eq(agentSettingsTable.agentId, agentId))

    await fetchWithAuthServerResilient(GO_RESTART_AGENT_URL(agentId), {
      method: "POST",
    }, {
      maxRetries: 3,
      retryCondition: (error, response) => {
        // Retry on network errors or 5xx errors, but not 4xx client errors
        return !response || (response.status >= 500 && response.status < 600)
      }
    })
    return { error: null }
    } catch (error) {
      return { error: "Could not update agent behavior" }
    }
  }, {
    debounceMs: 1000, // Wait 1 second for rapid changes
    lockTimeout: 30000 // 30 second timeout
  })
}
