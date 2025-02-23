import { db } from "@/db"
import { actionsTable, agentsTable } from "@/db/schema"
import { createClient } from "@/lib/utils/supabase/server"
import { desc, eq } from "drizzle-orm"

export async function getAgentActions(agentId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error) {
    console.error("Error getting user", error)
    return null
  }
  if (!data.user) {
    console.error("No user found")
    return null
  }
  try {
    const [agent, actions] = await Promise.all([
      db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      }),
      db.query.actionsTable.findMany({
        where: eq(actionsTable.agentId, agentId),
        limit: 100,
        orderBy: desc(actionsTable.createdAt),
      }),
    ])

    if (!agent || agent.userId !== data.user.id) {
      console.error("Agent not found or unauthorized")
      return null
    }
    return actions
  } catch (error) {
    console.error("Error getting agent actions", error)
    return null
  }
}
