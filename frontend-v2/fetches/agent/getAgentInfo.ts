import { db } from "@/db"
import { getUserInfo } from "../user/getUserInfo"
import { agentsTable } from "@/db/schema/agent/agent-schema"
import { eq } from "drizzle-orm"

export const getAgentInfo = async (agentId: string) => {
  const { data, error } = await getUserInfo()
  if (error || !data) {
    return { data: null, error: "Error fetching user info" }
  }
  if (!data.agents.find((agent) => agent.id === agentId)) {
    return { data: null, error: "Agent not found" }
  }

  const agent = await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, agentId),
    with: {
      character: true,
      auth: true,
      backgroundData: true,
    },
  })
  if (!agent) {
    return { data: null, error: "Agent not found" }
  }
  return { data: agent, error: null }
}
