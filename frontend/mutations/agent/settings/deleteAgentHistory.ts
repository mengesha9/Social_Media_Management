"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  db,
  cacheTable,
  memoriesTable,
  agentLogsTable,
  eq,
  and,
  ne,
  credentialsTable,
  TwitterCredentials,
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

    const agent = user.agents.find((agent) => agent.id === agentId)
    if (!agent) {
      return { error: "Agent not found" }
    }

    const credentials = await db.query.credentialsTable.findFirst({
      where: eq(credentialsTable.id, agent.credentialsId!),
    })

    // do in a transaction
    await db.transaction(async (tx) => {
      await tx
        .delete(cacheTable)
        .where(
          and(
            eq(cacheTable.agentId, agentId),
            ne(
              cacheTable.key,
              `twitter_guest_token_${(credentials?.data as TwitterCredentials).username}`,
            ),
            ne(
              cacheTable.key,
              `twitter_cookies_${(credentials?.data as TwitterCredentials).username}`,
            ),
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
