import { db, actionsTable, elizaAgentTable } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"
import { desc, eq } from "drizzle-orm"

export const getAgentInfo = async (agentId: string) => {
  const { data, error } = await getUserInfo()
  if (error || !data) {
    return { data: null, error: "Error fetching user info" }
  }
  if (!data.agents.find((agent) => agent.id === agentId)) {
    return { data: null, error: "Agent not found" }
  }

  const agent = await db.query.elizaAgentTable.findFirst({
    where: eq(elizaAgentTable.id, agentId),
    with: {
      actions: {
        limit: 50,
        orderBy: desc(actionsTable.createdAt),
      },
    },
  })
  if (!agent) {
    return { data: null, error: "Agent not found" }
  }
  return { data: agent, error: null }
}
