"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, elizaAgentTable, eq } from "@squib/db"
import { revalidatePath } from "next/cache"
import deleteAgentHistory from "./deleteAgentHistory"

export default async function deleteAgent(agentId: string) {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find((agent) => agent.id === agentId)
    if (!agent) {
      return { error: "Agent not found" }
    }
    await deleteAgentHistory(agentId)

    await db.delete(elizaAgentTable).where(eq(elizaAgentTable.id, agentId))
    return { error: null }
  } catch (error) {
    return { error: "Could not delete agent" }
  } finally {
    revalidatePath("/dashboard/agents")
  }
}
