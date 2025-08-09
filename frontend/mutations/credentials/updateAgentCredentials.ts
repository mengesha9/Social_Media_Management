"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentsTable, db, eq, InferSelectModel } from "@squib/db"

export async function updateAgentCredentials(agentId: string, credentialsId: string) {
  try {
    const { data, error } = await getUserInfo({ withCredentials: true, withAgents: true })
    if (!data || error) {
      console.error("[updateAgentCredentials] User not found", error)
      return { foundCredentials: null, error: "User not found" }
    }
    const foundAgent = data.agents.find((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)
    const foundCredentials = data.credentials.find((credential: any) => credential.id === credentialsId)
    if (!foundAgent || !foundCredentials) {
      console.error("[updateAgentCredentials] Agent or credentials not found", {
        agentId,
        credentialsId,
      })
      return { foundCredentials: null, error: "Agent or credentials not found" }
    }
    if (foundAgent.client !== foundCredentials.client) {
      console.error("[updateAgentCredentials] Agent and credentials client mismatch", {
        agentId,
        credentialsId,
      })
      return { foundCredentials: null, error: "Agent and credentials client mismatch" }
    }

    // Use transaction to prevent race conditions
    await db.transaction(async (tx) => {
      await tx
        .update(agentsTable)
        .set({
          credentialsId,
        })
        .where(eq(agentsTable.id, agentId))
    })
    return { foundCredentials, error: null }
  } catch (error) {
    console.error("[updateAgentCredentials] Error updating agent credentials", error)
    return { foundCredentials: null, error: "Error updating agent credentials" }
  }
}
