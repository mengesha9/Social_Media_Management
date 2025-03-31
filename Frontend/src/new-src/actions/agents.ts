"use server"

import { db } from "@/db"
import { agentsTable } from "@/db/schema"
import { Agent, AgentStatus } from "@/new-src/actions/types/agent"
import { desc, eq } from "drizzle-orm"

const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

export const getAgents = async (
  userId: string
): Promise<{
  success: boolean
  error?: string
  agents: Agent[]
  agentStatus: AgentStatus
}> => {
  try {
    if (!userId) {
      return {
        success: false,
        error: "User ID is required",
        agents: [],
        agentStatus: {},
      }
    }

    // Directly query only the agents for the user
    // This is more efficient than loading the user with nested relations
    const agents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
      orderBy: desc(agentsTable.createdAt),
    })

    // If the user has no agents, return an empty array
    if (agents.length === 0) {
      return {
        success: true,
        agents: [],
        agentStatus: {},
      }
    }

    // If the GO_API_URL is not defined, throw an error
    if (!GO_API_URL) {
      throw new Error("GO_API_URL is not defined")
    }

    // Get the agent IDs
    const agentIds = agents.map((agent) => agent.id)

    // If the agent IDs are a string, return the agent IDs
    // Otherwise, join the agent IDs with a comma
    const query = typeof agentIds === "string" ? agentIds : agentIds.join(",")

    // Fetch the agent status
    const response = await fetch(
      `${GO_API_URL}/user/agents/status?agentIds=${query}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-User-ID": userId,
        },
      }
    )

    // If the response is not ok, throw an error
    if (!response.ok) {
      throw new Error("Failed to fetch agents")
    }

    // Parse the response as JSON
    const agentStatus = await response.json()

    // Return the agents and the agent status
    return {
      success: true,
      agents,
      agentStatus,
    }
  } catch (error) {
    console.error("Error fetching agents:", error)
    return {
      success: false,
      error: "Failed to fetch agents",
      agents: [],
      agentStatus: {},
    }
  }
}
