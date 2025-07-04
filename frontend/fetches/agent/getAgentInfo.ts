import { db, eq, desc, actionsTable, elizaAgentTable } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

export const getAgentInfo = async (
  agentId: string,
  {
    withActions = false,
  }: {
    withActions?: boolean
  } = {}
) => {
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
      actions: withActions
        ? {
            limit: 100,
            orderBy: desc(actionsTable.createdAt),
          }
        : undefined,
    },
  })
  if (!agent) {
    return { data: null, error: "Agent not found" }
  }
  return { data: agent, error: null }
}
