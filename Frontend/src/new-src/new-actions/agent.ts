"use server"

import { AgentHelpers } from "@/new-src/new-actions/helpers"
import { AgentTypes } from "@/new-src/new-actions/types"

/**
 * Create a delay promise that resolves after the specified time
 * @param ms - The time to wait in milliseconds
 * @returns A promise that resolves after the specified time
 */
const delay = (ms: number): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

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

/**
 * Start an agent with proper error handling and timeout
 * @param userId - The user's ID
 * @param agentId - The agent's ID
 * @param maxAgents - The maximum number of agents
 * @returns The success status and the error message
 */
export const startAgent = async (
  userId: string,
  agentId: string,
  maxAgents: number
): Promise<{ success: boolean; error?: string; maxReached?: boolean }> => {
  // Check if the userId and agentId are provided
  if (!userId || !agentId) {
    return {
      success: false,
      error: "User ID and agent ID are required",
    }
  }

  // Check if the max agents is provided
  if (!maxAgents) {
    return {
      success: false,
      error: "Max agents is required",
    }
  }

  try {
    const {
      data: { agentStatus },
    } = await getAgents(userId)

    const runningAgents = Object.values(agentStatus).filter(
      (status) => status === true
    ).length

    // Check if the max agents are reached
    if (maxAgents && runningAgents >= maxAgents) {
      // Log the error
      console.error("Max agents reached")

      // Return false if the max agents are reached
      return {
        success: false,
        error: "Max agents reached",
        maxReached: true,
      }
    }

    // Create a minimum delay of 5 seconds
    const minimumDelay = delay(5000)

    // Update the agent status
    const updatePromise = AgentHelpers.updateAgentStatus(
      userId,
      agentId,
      "start"
    )

    // Wait for both the update to complete and the minimum delay
    const [response] = await Promise.all([updatePromise, minimumDelay])

    // Check if the response is ok
    if (!response.success) {
      throw new Error(response.error ?? "Failed to start agent")
    }

    // Return true if the agent starts successfully
    return { success: true }
  } catch (error) {
    // Log the error
    console.error("Error starting agent:", error)

    // Return false if the agent fails to start
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to start agent",
    }
  }
}

/**
 * Stop an agent with proper error handling and timeout
 * @param userId - The user's ID
 * @param agentId - The agent's ID
 * @returns The success status and the error message
 */
export const stopAgent = async (
  userId: string,
  agentId: string
): Promise<{ success: boolean; error?: string }> => {
  // Check if the userId and agentId are provided
  if (!userId || !agentId) {
    return {
      success: false,
      error: "User ID and agent ID are required",
    }
  }

  try {
    // Create a minimum delay of 5 seconds
    const minimumDelay = delay(5000)

    // Update the agent status
    const updatePromise = AgentHelpers.updateAgentStatus(
      userId,
      agentId,
      "stop"
    )

    // Wait for both the update to complete and the minimum delay
    const [response] = await Promise.all([updatePromise, minimumDelay])

    // Check if the response is ok
    if (!response.success) {
      throw new Error(response.error ?? "Failed to stop agent")
    }

    // Return true if the agent stops successfully
    return { success: true }
  } catch (error) {
    // Log the error
    console.error("Error stopping agent:", error)

    // Return false if the agent fails to stop
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to stop agent",
    }
  }
}

/**
 * Delete an agent with proper error handling and timeout
 * @param userId - The user's ID
 * @param agentId - The agent's ID
 * @returns The success status and the error message
 */
export const deleteAgent = async (
  userId: string,
  agentId: string
): Promise<{ success: boolean; error?: string }> => {
  // Check if the userId and agentId are provided
  if (!userId || !agentId) {
    return {
      success: false,
      error: "User ID and agent ID are required",
    }
  }

  try {
    // Delete the agent
    const response = await AgentHelpers.deleteAgent(userId, agentId)

    // Check if the response is ok
    if (!response.success) {
      throw new Error(response.error ?? "Failed to delete agent")
    }

    // Return true if the agent deletes successfully
    return { success: true }
  } catch (error) {
    // Log the error
    console.error("Error deleting agent:", error)

    // Return false if the agent fails to delete
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete agent",
    }
  }
}
