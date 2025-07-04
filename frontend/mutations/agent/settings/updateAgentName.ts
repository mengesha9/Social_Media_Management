"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, elizaAgentTable, eq } from "@squib/db"

export default async function updateAgentName(name: string, agentId: string) {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find((agent) => agent.id === agentId)
    if (!agent) {
      return { error: "Agent not found" }
    }
    await db
      .update(elizaAgentTable)
      .set({
        name,
      })
      .where(eq(elizaAgentTable.id, agentId))
    return { error: null }
  } catch (error) {
    return { error: "Could not update agent name" }
  }
}
