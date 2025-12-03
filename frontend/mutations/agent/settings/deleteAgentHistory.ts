"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  agentLogsTable,
  agentsTable,
  cacheTable,
  db,
  eq,
  InferSelectModel,
  memoriesTable,
} from "@squib/db"

export default async function deleteAgentHistory(agentId: string) {
  try {
    const { data: user, error } = await getUserInfo({
      withAgents: true,
    })
    if (error || !user) {
      return { error: "Could not get user info" }
    }
    if (!user.agents) {
    }

    const agent = user.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )
    if (!agent) {
      return { error: "Agent not found" }
    }

    // do in a transaction
    await db.transaction(async (tx) => {
      await tx.delete(cacheTable).where(eq(cacheTable.agentId, agentId))
      await tx.delete(agentLogsTable).where(eq(agentLogsTable.agentId, agentId))
      await tx.delete(memoriesTable).where(eq(memoriesTable.agentId, agentId))
    })
    return { error: null }
  } catch (error) {
    return { error: "Could not delete agent history" }
  }
}
