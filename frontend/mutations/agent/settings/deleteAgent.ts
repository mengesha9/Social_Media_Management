"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, agentsTable, eq, InferSelectModel } from "@squib/db"
import { revalidatePath } from "next/cache"
import deleteAgentHistory from "./deleteAgentHistory"

export default async function deleteAgent(agentId: string) {
  try {
    const { data: user, error } = await getUserInfo({ withAgents: true })
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)
    if (!agent) {
      return { error: "Agent not found" }
    }
    const { error: historyError } = await deleteAgentHistory(agentId)
    if (historyError) {
      console.error(historyError)
      return { error: historyError }
    }

    await db.delete(agentsTable).where(eq(agentsTable.id, agentId))
    return { error: null }
  } catch (error) {
    console.error(error)
    return { error: "Could not delete agent" }
  } finally {
    revalidatePath("/dashboard/agents")
  }
}
