"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentsTable, db, eq, InferSelectModel } from "@squib/db"

export async function removeAgentCredentials(agentId: string) {
  try {
    const { data, error } = await getUserInfo({ withAgents: true })
    if (!data || error) {
      return { error: "User not found" }
    }

    const foundAgent = data.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )

    if (!foundAgent) {
      return { error: "Agent not found" }
    }

    // Check if agent has credentials to remove
    if (!foundAgent.credentialsId) {
      return { error: "Agent has no credentials to remove" }
    }

    // Check if agent is running - must be stopped first
    if (foundAgent.status === "running") {
      return { error: "Please stop the agent before removing credentials" }
    }

    // Use transaction to prevent race conditions
    await db.transaction(async (tx) => {
      await tx
        .update(agentsTable)
        .set({
          credentialsId: null,
        })
        .where(eq(agentsTable.id, agentId))
    })

    return { error: null }
  } catch (error) {
    return { error: "Error removing agent credentials" }
  }
}
