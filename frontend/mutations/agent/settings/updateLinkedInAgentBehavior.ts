"use server"

import { GO_RESTART_AGENT_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServerResilient } from "@/lib/fetches/fetchWithAuthServerResilient"
import { withUpdateLock } from "@/lib/utils/updateLocks"
import { linkedinAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import { db, eq, agentSettingsTable, agentsTable, charactersTable, LinkedinAgentSettings, InferSelectModel } from "@squib/db"
import z from "zod"

export default async function updateLinkedinAgentBehavior(
  agentId: string,
  behavior: z.infer<typeof linkedinAgentBehaviorSchema>,
) {
  return withUpdateLock(`linkedin-settings-${agentId}`, async () => {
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

    const validatedBehavior = linkedinAgentBehaviorSchema.safeParse(behavior)
    if (!validatedBehavior.success) {
      return { error: "Invalid behavior" }
    }

    await db
      .update(agentSettingsTable)
      .set({
        settings: {
          ...agentSettings.settings.settings,
          postBehavior: validatedBehavior.data.postBehavior,
          maxPostsPerWeek: validatedBehavior.data.maxPostsPerWeek,
          replyBehavior: validatedBehavior.data.replyBehavior,
          maxRepliesPerWeek: validatedBehavior.data.maxRepliesPerWeek,
          reactionBehavior: validatedBehavior.data.reactionBehavior,
          maxReactionsPerWeek: validatedBehavior.data.maxReactionsPerWeek,
          // Community engagement settings (Pro feature)
          communityLikeEnabled: validatedBehavior.data.communityLikeEnabled,
          communityEngagementRate: validatedBehavior.data.communityEngagementRate,
          communityDelayMinMinutes: validatedBehavior.data.communityDelayMinMinutes,
          communityDelayMaxMinutes: validatedBehavior.data.communityDelayMaxMinutes,
        } as LinkedinAgentSettings,
      })
      .where(eq(agentSettingsTable.agentId, agentId))

    // Update character length constraints if provided
    // Convert word counts to character counts (1 word ≈ 5 characters)
    if (agent.characterId && (validatedBehavior.data.typicalPostLength || validatedBehavior.data.typicalReplyLength)) {
      const updates: any = {}
      
      if (validatedBehavior.data.typicalPostLength) {
        updates.postLengthConstraints = {
          min: validatedBehavior.data.typicalPostLength[0] * 5,
          max: validatedBehavior.data.typicalPostLength[1] * 5,
        }
      }
      
      if (validatedBehavior.data.typicalReplyLength) {
        updates.replyLengthConstraints = {
          min: validatedBehavior.data.typicalReplyLength[0] * 5,
          max: validatedBehavior.data.typicalReplyLength[1] * 5,
        }
      }
      
      await db
        .update(charactersTable)
        .set(updates)
        .where(eq(charactersTable.id, agent.characterId))
    }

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
