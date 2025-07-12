"use server"

import { db, agentsTable, eq } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { z } from "zod"
import { agentSettingsSchema } from "@/schemas/analytics/agent-behavior-schema"

export const updateAgentBehaviorLimits = async (
  agentId: string,
  settings: z.infer<typeof agentSettingsSchema>,
) => {
  try {
    const parsed = agentSettingsSchema.safeParse(settings)
    if (!parsed.success) {
      return { data: null, error: parsed.error.message }
    }
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return { data: null, error: "Error fetching user info" }
    }
    // check if user owns agent
    if (!data.agents.some((agent) => agent.id === agentId)) {
      return { data: null, error: "You do not own this agent" }
    }

    const existingAgent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!existingAgent) {
      return { data: null, error: "Agent not found" }
    }

    // TODO: fix this t actually update the settings tbale
    return { data: true, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Error updating agent behavior limits" }
  }
}
