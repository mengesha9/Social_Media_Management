"use server"

import { AgentHelpers } from "@/new-src/new-actions/helpers"
import { AgentTypes } from "@/new-src/new-actions/types"

/**
 * Creates a delay promise that resolves after the specified time
 * Used for synchronizing operations and providing user feedback
 * 
 * @param {number} ms - Milliseconds to delay
 * @returns {Promise<void>} Promise that resolves after the delay
 */
const delay = (ms: number): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Response structure for agent operations
 * @interface AgentOperationResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message if operation failed
 * @property {object} data - Result data container
 * @property {AgentTypes.AgentSchema[]} data.agents - User's configured agents
 * @property {AgentTypes.AgentStatusSchema} data.agentStatus - Current runtime status of agents
 */
interface AgentOperationResponse {
  success: boolean
  error?: string
  data: {
    agents: AgentTypes.AgentSchema[]
    agentStatus: AgentTypes.AgentStatusSchema
  }
}

/**
 * Retrieves all agents and their current runtime status for a user
 * Provides core information for agent management interfaces
 * 
 * @param {string} userId - User's unique identifier
 * @returns {Promise<AgentOperationResponse>} Agents and their status
 */
export const getAgents = async (
  userId: string
): Promise<AgentOperationResponse> => {
  // Validate required user ID
  if (!userId) {
    console.error("Missing required user ID for agent retrieval")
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
    // Fetch user's agents
    const agents = await AgentHelpers.getAgentsByUser(userId)

    // Validate agent retrieval
    if (!agents.success || !agents.data?.agents) {
      throw new Error(agents.error ?? "Failed to get agents")
    }

    // Return early if user has no agents
    if (agents.data.agents.length === 0) {
      return {
        success: true,
        data: {
          agents: [],
          agentStatus: {},
        },
      }
    }

    // Fetch runtime status for all agents
    const agentStatus = await AgentHelpers.getAgentsStatus(agents.data.agents)

    // Validate status retrieval
    if (!agentStatus.success || !agentStatus.data?.agentStatus) {
      throw new Error(agentStatus.error ?? "Failed to get agent status")
    }

    // Return agents with their status
    return {
      success: true,
      data: {
        agents: agents.data.agents,
        agentStatus: agentStatus.data.agentStatus,
      },
    }
  } catch (error) {
    console.error("Error getting agents:", error)
    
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
 * Response structure for agent control operations
 * @interface AgentControlResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message if operation failed
 * @property {boolean} [maxReached] - Whether maximum running agents limit was reached
 */
interface AgentControlResponse {
  success: boolean
  error?: string
  maxReached?: boolean
}

/**
 * Starts an agent with proper error handling and user feedback
 * Enforces maximum running agent limit based on user's subscription
 * 
 * @param {string} userId - User's unique identifier
 * @param {string} agentId - Agent's unique identifier
 * @param {number} maxAgents - Maximum allowed running agents
 * @returns {Promise<AgentControlResponse>} Start operation result
 */
export const startAgent = async (
  userId: string,
  agentId: string,
  maxAgents: number
): Promise<AgentControlResponse> => {
  // Validate required parameters
  if (!userId || !agentId) {
    return {
      success: false,
      error: "User ID and agent ID are required",
    }
  }

  // Validate max agents limit
  if (!maxAgents || maxAgents < 1) {
    return {
      success: false,
      error: "Max agents is required",
    }
  }

  try {
    // Get current agent status to check running count
    const { data: { agentStatus } } = await getAgents(userId)

    // Count currently running agents
    const runningAgents = Object.values(agentStatus).filter(status => status === true).length

    // Check if starting another agent would exceed the limit
    if (runningAgents >= maxAgents) {
      console.error("Maximum agent limit reached")
      return {
        success: false,
        error: "Max agents reached",
        maxReached: true,
      }
    }

    // Create a minimum delay for better user experience
    const MINIMUM_RESPONSE_TIME = 5000; // 5 seconds
    const minimumDelay = delay(MINIMUM_RESPONSE_TIME)

    // Start the agent
    const updatePromise = AgentHelpers.updateAgentStatus(
      userId,
      agentId,
      "start"
    )

    // Wait for both the update and minimum delay
    const [response] = await Promise.all([updatePromise, minimumDelay])

    // Validate response
    if (!response.success) {
      throw new Error(response.error ?? "Failed to start agent")
    }

    return { success: true }
  } catch (error) {
    console.error("Error starting agent:", error)
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to start agent",
    }
  }
}

/**
 * Stops a running agent with proper error handling
 * Provides a minimum delay for user feedback
 * 
 * @param {string} userId - User's unique identifier
 * @param {string} agentId - Agent's unique identifier
 * @returns {Promise<AgentControlResponse>} Stop operation result
 */
export const stopAgent = async (
  userId: string,
  agentId: string
): Promise<AgentControlResponse> => {
  // Validate required parameters
  if (!userId || !agentId) {
    return {
      success: false,
      error: "User ID and agent ID are required",
    }
  }

  try {
    // Create a minimum delay for better user experience
    const MINIMUM_RESPONSE_TIME = 5000; // 5 seconds
    const minimumDelay = delay(MINIMUM_RESPONSE_TIME)

    // Stop the agent
    const updatePromise = AgentHelpers.updateAgentStatus(
      userId,
      agentId,
      "stop"
    )

    // Wait for both the update and minimum delay
    const [response] = await Promise.all([updatePromise, minimumDelay])

    // Validate response
    if (!response.success) {
      throw new Error(response.error ?? "Failed to stop agent")
    }

    return { success: true }
  } catch (error) {
    console.error("Error stopping agent:", error)
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to stop agent",
    }
  }
}

/**
 * Permanently deletes an agent with proper error handling
 * Removes agent from database and deallocates any resources
 * 
 * @param {string} userId - User's unique identifier
 * @param {string} agentId - Agent's unique identifier
 * @returns {Promise<AgentControlResponse>} Delete operation result
 */
export const deleteAgent = async (
  userId: string,
  agentId: string
): Promise<AgentControlResponse> => {
  // Validate required parameters
  if (!userId || !agentId) {
    return {
      success: false,
      error: "User ID and agent ID are required",
    }
  }

  try {
    // Delete the agent
    const response = await AgentHelpers.deleteAgent(userId, agentId)

    // Validate response
    if (!response.success) {
      throw new Error(response.error ?? "Failed to delete agent")
    }

    return { success: true }
  } catch (error) {
    console.error("Error deleting agent:", error)
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete agent",
    }
  }
}
