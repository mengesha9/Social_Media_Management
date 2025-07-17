"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { AgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { db, cacheTable, memoriesTable, agentLogsTable, eq, and, ne } from "@squib/db"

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

    const agent = user.agents.find((agent) => agent.id === agentId)
    if (!agent) {
      return { error: "Agent not found" }
    }

    // do in a transaction
    await db.transaction(async (tx) => {
      await tx
        .delete(cacheTable)
        .where(
          and(
            eq(cacheTable.agentId, agentId),
            ne(cacheTable.key, `twitter_guest_token_${agent.client}`),
            ne(cacheTable.key, `twitter_cookies_${agent.client}`),
          ),
        )
      await tx.delete(agentLogsTable).where(eq(agentLogsTable.agentId, agentId))
      await tx.delete(memoriesTable).where(eq(memoriesTable.agentId, agentId))
    })
    return { error: null }
  } catch (error) {
    console.error(error)
    return { error: "Could not delete agent history" }
  }
}
