import { db, elizaAgentTable, usersTable } from "@squib/db"
import { InferSelectModel, eq } from "drizzle-orm"

export const getAgent = async (
  agentId: string
): Promise<{
  data: {
    agent: InferSelectModel<typeof elizaAgentTable>
    user: InferSelectModel<typeof usersTable> | null
  } | null
  error: string | null
}> => { 
  try {
    const agent = await db.query.elizaAgentTable.findFirst({
      where: eq(elizaAgentTable.id, agentId),
    })

    if (!agent) {
      return { data: null, error: "Agent not found" }
    }

    let user = null
    if (agent.userId) {
      user = await db.query.usersTable.findFirst({
        where: eq(usersTable.id, agent.userId),
      })
    }

    if (!user) {
      return { data: null, error: "User not found" }
    }

    return {
      data: {
        agent,
        user,
      },
      error: null,
    }
  } catch (error) {
    console.error("Error in getAgent:", error)
    return { data: null, error: "An unexpected error occurred" }
  }
}
