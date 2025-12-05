"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createServerTRPCClient } from "@/lib/trpc/server"
import { withUpdateLock } from "@/lib/utils/updateLocks"
import { linkedinAgentBehaviorSchema } from "@/schemas/analytics/agent-settings-schema"
import {
  agentSettingsTable,
  agentsTable,
  charactersTable,
  db,
  eq,
  InferSelectModel,
  LinkedinAgentSettings,
} from "@squib/db"
import z from "zod"

export default async function updateLinkedinAgentBehavior(
  agentId: string,
  behavior: z.infer<typeof linkedinAgentBehaviorSchema>,
) {
  return withUpdateLock(
    `linkedin-settings-${agentId}`,
    async () => {
      try {
        const { data: user, error } = await getUserInfo({ withAgents: true })
        if (error || !user) {
          return { error: "Could not get user info" }
        }

        const agent = user.agents.find(
          (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
        )
        if (!agent) {
          return { error: "Agent not found" }
        }

        const agentSettings = (await db.query.agentsTable.findFirst({
          where: eq(agentsTable.id, agentId),
          with: {
            settings: true,
          },
        })) as
          | (typeof agentsTable.$inferSelect & {
              settings: typeof agentSettingsTable.$inferSelect | null
            })
          | undefined

        if (!agentSettings || !agentSettings.settings) {
          return { error: "Agent settings not found" }
        }

        const validatedBehavior = linkedinAgentBehaviorSchema.safeParse(behavior)
        if (!validatedBehavior.success) {
          return { error: "Invalid behavior" }
        }

        const { knowledgeGroundingAutoEnabled, knowledgeGroundingAutoMode, ...restBehavior } =
          validatedBehavior.data

        type LinkedinSettingsWithGrounding = LinkedinAgentSettings & {
          knowledgeGrounding?: {
            auto?: { enabled?: boolean; mode?: "loose" | "strict" }
          }
        }

        const currentSettings = (agentSettings.settings.settings ??
          {}) as Partial<LinkedinSettingsWithGrounding>

        const updatedSettings: LinkedinSettingsWithGrounding = {
          ...currentSettings,
          ...restBehavior,
          knowledgeGrounding: {
            ...(currentSettings.knowledgeGrounding ?? {}),
            auto: {
              enabled: knowledgeGroundingAutoEnabled,
              mode: knowledgeGroundingAutoMode,
            },
          },
          canPostImages: currentSettings.canPostImages ?? true,
          client: "linkedin",
        }

        await db
          .update(agentSettingsTable)
          .set({
            settings: updatedSettings,
          })
          .where(eq(agentSettingsTable.agentId, agentId))

        // Update character length constraints if provided
        // Convert word counts to character counts (1 word ≈ 5 characters)
        if (
          agent.characterId &&
          (validatedBehavior.data.typicalPostLength || validatedBehavior.data.typicalReplyLength)
        ) {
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

        const trpc = await createServerTRPCClient()

        await trpc.sigma.restartAgent.mutate({ id: agentId })
        return { error: null }
      } catch (error) {
        console.error(error)
        return { error: "Could not update agent behavior" }
      }
    },
    {
      debounceMs: 1000, // Wait 1 second for rapid changes
      lockTimeout: 30000, // 30 second timeout
    },
  )
}
