"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentsTable, db, eq } from "@squib/db"

export async function updateAgentCredentials(agentId: string, credentialsId: string) {
  try {
    const { data, error } = await getUserInfo({ withCredentials: true, withAgents: true })
    if (!data || error) {
      console.error("[updateAgentCredentials] User not found", error)
      return { error: "User not found" }
    }
    const foundAgent = data.agents.find((agent) => agent.id === agentId)
    const foundCredentials = data.credentials.find((credential) => credential.id === credentialsId)
    if (!foundAgent || !foundCredentials) {
      console.error("[updateAgentCredentials] Agent or credentials not found", {
        agentId,
        credentialsId,
      })
      return { error: "Agent or credentials not found" }
    }
    await db
      .update(agentsTable)
      .set({
        credentialsId,
      })
      .where(eq(agentsTable.id, agentId))
    return { error: null }
  } catch (error) {
    console.error("[updateAgentCredentials] Error updating agent credentials", error)
    return { error: "Error updating agent credentials" }
  }
}
