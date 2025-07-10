"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  db,
  cacheTable,
  memoriesTable,
  agentLocksTable,
  agentLogsTable,
  agentUserLogsTable,
  agentSettingsTable,
  agentCoordinationTable,
  eq,
} from "@squib/db"

export default async function deleteAgentHistory(agentId: string) {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find((agent) => agent.id === agentId)
    if (!agent) {
      return { error: "Agent not found" }
    }

    // do in a transaction
    await db.transaction(async (tx) => {
      await tx.delete(cacheTable).where(eq(cacheTable.agentId, agentId))
      await tx
        .delete(agentLocksTable)
        .where(eq(agentLocksTable.agentId, agentId))
      await tx.delete(agentLogsTable).where(eq(agentLogsTable.agentId, agentId))
      await tx.delete(memoriesTable).where(eq(memoriesTable.agentId, agentId))
      await tx
        .delete(agentCoordinationTable)
        .where(eq(agentCoordinationTable.agentId, agentId))
      await tx
        .delete(agentSettingsTable)
        .where(eq(agentSettingsTable.agentId, agentId))
      await tx
        .delete(agentUserLogsTable)
        .where(eq(agentUserLogsTable.agentId, agentId))
    })
    return { error: null }
  } catch (error) {
    return { error: "Could not delete agent history" }
  }
}
