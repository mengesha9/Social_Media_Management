"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { checkAgentAccess } from "@/utils/checkAgentAccess"
import { agentsTable, db, eq } from "@squib/db"

export default async function updateAgentName(name: string, agentId: string) {
  try {
    const { data: user, error } = await getUserInfo({ withAgents: true })
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const { hasAccess, error: accessError } = await checkAgentAccess(agentId, user.id, "write")
    if (!hasAccess) {
      return { error: accessError || "Access denied" }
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
