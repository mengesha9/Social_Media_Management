"use server"

import { AgentHelpers } from "@/new-src/new-actions/helpers"
import { AgentTypes } from "@/new-src/new-actions/types"

/**
 * Get the agents and the agent status
 * @param userId - The user's ID
 * @returns The agents and the agent status
 */
export const getAgents = async (
  userId: string
): Promise<{
  success: boolean
  error?: string
  data: {
    agents: AgentTypes.AgentSchema[]
    agentStatus: AgentTypes.AgentStatusSchema
  }
}> => {
  // Check if the userId is provided
  if (!userId) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "User ID is required",
      data: {
        agents: [],
        agentStatus: {},
      },
    }
  }

  try {
    // Get the agents by user
    const agents = await AgentHelpers.getAgentsByUser(userId)

    // Check if the agents were retrieved successfully
    if ((agents && !agents.success) || !agents.data || !agents.data.agents) {
      throw new Error(agents.error ?? "Failed to get agents")
    }

    // Check if the agents are empty
    if (agents.data.agents.length === 0) {
      // Create an empty agent response
      return {
        success: true,
        data: {
          agents: [],
          agentStatus: {},
        },
      }
    }

    // Get the agent status
    const agentStatus = await AgentHelpers.getAgentsStatus(agents.data.agents)

    // Check if the agent status was retrieved successfully
    if (
      !agentStatus.success ||
      !agentStatus.data ||
      !agentStatus.data.agentStatus
    ) {
      throw new Error(agentStatus.error ?? "Failed to get agent status")
    }

    // Return the agents and the agent status
    return {
      success: true,
      data: {
        agents: agents.data.agents ?? [],
        agentStatus: agentStatus.data.agentStatus ?? {},
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error getting agents: ", error)

    // Return false if the agents fail to get
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to get agents",
      data: {
        agents: [],
        agentStatus: {},
      },
    }
  }
}
