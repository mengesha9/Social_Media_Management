"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentsTable, db, eq, InferSelectModel } from "@squib/db"

export default async function updateAgentName(name: string, agentId: string) {
  try {
    const { data: user, error } = await getUserInfo({ withAgents: true })
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )
    if (!agent) {
      return { error: "Agent not found" }
    }
    await db
      .update(agentsTable)
      .set({
        name,
      })
      .where(eq(agentsTable.id, agentId))
    return { error: null }
  } catch (error) {
    return { error: "Could not update agent name" }
  }
}
