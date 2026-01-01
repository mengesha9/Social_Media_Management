"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createServerTRPCClient } from "@/lib/trpc/server"
import { checkAgentAccess } from "@/utils/checkAgentAccess"
import { agentsTable, db, eq, linkedinKeywordSearchesTable } from "@squib/db"
import { revalidatePath } from "next/cache"
import deleteAgentHistory from "./deleteAgentHistory"

export default async function deleteAgent(agentId: string) {
  try {
    const { data: user, error } = await getUserInfo({ withAgents: true })
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const { hasAccess, error: accessError } = await checkAgentAccess(agentId, user.id, "write")
    if (!hasAccess) {
      return { error: accessError || "Access denied" }
    }

    // Get the agent to check client type and status
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    // Stop the agent in sigma-engine first if it's running
    if (agent?.status === "running" || agent?.status === "starting") {
      try {
        const trpc = await createServerTRPCClient()
        await trpc.sigma.stopAgent.mutate({ id: agentId })
        // Wait for sigma to fully stop the agent before deleting from database
        await new Promise((resolve) => setTimeout(resolve, 2000))
      } catch {
        // Continue even if stop fails - agent may not be running in sigma
      }
    }

    const { error: historyError } = await deleteAgentHistory(agentId)
    if (historyError) {
      return { error: historyError }
    }

    // Delete LinkedIn keywords if this is a LinkedIn agent
    if (agent?.client === "linkedin") {
      await db
        .delete(linkedinKeywordSearchesTable)
        .where(eq(linkedinKeywordSearchesTable.userId, user.id))
    }

    await db.delete(agentsTable).where(eq(agentsTable.id, agentId))
    return { error: null }
  } catch (error) {
    return { error: "Could not delete agent" }
  } finally {
    revalidatePath("/dashboard/agents")
  }
}
