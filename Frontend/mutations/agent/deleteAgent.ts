"use server"

import { AGENT_API_STATUS_URL, AGENT_API_STOP_URL } from "@/constants/api"
import { db } from "@/db"
import { agentsTable } from "@/db/schema"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { and, eq } from "drizzle-orm"

export const deleteAgent = async (agentId: string) => {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return { data: null, error: "Failed to get user info" }
    }

    if (!data.agents.find((agent) => agent.id === agentId)) {
      return { data: null, error: "Agent not found" }
    }

    // check if agent is running
    const res = await fetchWithAuthServer(
      `${AGENT_API_STATUS_URL}?agentIds=${agentId}`
    )
    if (res.status !== 200) {
      console.error("Failed to get agent status", res)
      return { data: null, error: "Failed to get agent status" }
    }

    const agentStatus = await res.json()

    if (agentStatus[agentId]) {
      const res = await fetchWithAuthServer(AGENT_API_STOP_URL(agentId), {
        method: "POST",
      })
      if (res.status !== 200) {
        console.error("Failed to stop agent", res)
        return { data: null, error: "Failed to stop agent" }
      }
    }

    await db
      .delete(agentsTable)
      .where(and(eq(agentsTable.id, agentId), eq(agentsTable.userId, data.id)))

    return { data: null, error: null }
  } catch (error) {
    console.error("Failed to delete agent", error)
    return { data: null, error: "Failed to delete agent" }
  }
}
