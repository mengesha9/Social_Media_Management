import { FullAgentInfo } from "@/types/agent"
import { db } from "@squib/db"
import { eq } from "drizzle-orm"
import "server-only"
import { getUserInfo } from "../user/getUserInfo"

export async function getAgent(agentId: string) {
  try {
    const { data: userData, error: userError } = await getUserInfo()
    if (userError || !userData) {
      return { data: null, error: "User not found" }
    }

    const userAgentIds = userData.agents.map((agent) => agent.id)
    if (!userAgentIds.includes(agentId)) {
      return { data: null, error: "Agent not found" }
    }

    // Get the agent data
    const agentData: FullAgentInfo = await db.transaction(async (tx) => {
      // Find the agent
      const agent = userData.agents.find((a) => a.id === agentId)
      if (!agent) {
        throw new Error("Agent not found")
      }

      // Get agent actions
      const actions = await tx.query.actionsTable.findMany({
        where: eq(tx.query.actionsTable.agentId, agentId),
        orderBy: [tx.query.actionsTable.createdAt.desc()],
        limit: 100,
      })

      // Get agent behavior limits
      const behaviorLimits = await tx.query.agentBehaviorLimitsTable.findFirst({
        where: eq(tx.query.agentBehaviorLimitsTable.agentId, agentId),
      })

      if (!behaviorLimits) {
        throw new Error("Agent behavior limits not found")
      }

      // Return combined agent data
      return {
        ...agent,
        actions,
        agentBehaviorLimits: behaviorLimits,
      }
    })

    return { data: agentData, error: null }
  } catch (error) {
    console.error("Error fetching agent:", error)
    return { data: null, error: "Failed to fetch agent data" }
  }
} 