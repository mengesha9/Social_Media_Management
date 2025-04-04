"use server"

import { db } from "@/db"
import { agentsTable } from "@/db/schema/agent/agent-schema"
import { AgentTypes } from "@/new-src/new-actions/types"
import { onFetch } from "@/new-src/new-actions/utils/onFetch"
import { desc, eq } from "drizzle-orm"

/**
 * Get the agents by user
 * @param userId - The user's ID
 * @returns The agents
 */
export const getAgentsByUser = async (
  userId: string
): Promise<{
  success: boolean
  error?: string
  data: {
    agents: AgentTypes.AgentSchema[]
  }
}> => {
  // Validate the userId
  if (!userId) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "User ID is required",
      data: {
        agents: [],
      },
    }
  }

  try {
    // Get the agents by user
    const agents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
      orderBy: desc(agentsTable.createdAt),
    })

    // Return the agents
    return {
      success: true,
      data: {
        agents,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error getting agents by user: ", error)

    // Return false if the agents fail to get
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to get agents",
      data: {
        agents: [],
      },
    }
  }
}

/**
 * Get the agent status
 * @param userId - The user's ID
 * @returns The agent status
 */
export const getAgentsStatus = async (
  agents: AgentTypes.AgentSchema[]
): Promise<{
  success: boolean
  error?: string
  data: {
    agentStatus: AgentTypes.AgentStatusSchema
  }
}> => {
  // Validate the agents
  if (!agents) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "Agents are required",
      data: {
        agentStatus: {},
      },
    }
  }

  try {
    // If the agents are empty, return the agent status
    if (agents.length === 0) {
      // Return the agent status
      return {
        success: true,
        data: { agentStatus: {} },
      }
    }

    // Get the agent IDs
    const agentIds = agents.map((agent) => agent.id)

    // If the agent IDs are a string, return the agent IDs
    // Otherwise, join the agent IDs with a comma
    const query = typeof agentIds === "string" ? agentIds : agentIds.join(",")

    // Get the GO API URL
    const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

    // Get the agent status
    const response = await onFetch(
      `${GO_API_URL}/user/agents/status?agentIds=${query}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      }
    )

    // Check if the response is ok
    if (!response.ok) {
      throw new Error(`Failed to get agent status: ${response.statusText}`)
    }

    // Parse the response as JSON
    const agentStatus = await response.json()

    // Return the agent status
    return {
      success: true,
      data: {
        agentStatus,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error getting agent status: ", error)

    // Return false if the agent status fails to get
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to get agent status",
      data: {
        agentStatus: {},
      },
    }
  }
}

/**
 * Update the agent status
 * @param userId - The user's ID
 * @param agentId - The agent's ID
 * @param action - The action to perform
 * @returns The agent status
 */
export const updateAgentStatus = async (
  userId: string,
  agentId: string,
  action: "start" | "stop"
): Promise<{
  success: boolean
  error?: string
}> => {
  // Validate the userId
  if (!userId || !agentId || !action) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "Missing required parameters",
    }
  }

  try {
    // Get the GO API URL
    const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

    // Check if the GO API URL is missing
    if (!GO_API_URL) {
      throw new Error("Missing GO API URL")
    }

    // Get the agent status
    const response = await onFetch(
      `${GO_API_URL}/user/agent/${agentId}/${action}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      }
    )

    // Check if the response is ok
    if (!response.ok) {
      throw new Error(`Failed to update agent status: ${response.statusText}`)
    }

    // Return the agent status
    return { success: true }
  } catch (error) {
    // Log the error
    console.error("Error updating agent status: ", error)

    // Return false if the agent status fails to update
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update agent status",
    }
  }
}

/**
 * Delete an agent
 * @param userId - The user's ID
 * @param agentId - The agent's ID
 * @returns The success status and the error message
 */
export const deleteAgent = async (
  userId: string,
  agentId: string
): Promise<{ success: boolean; error?: string }> => {
  // Validate the userId
  if (!userId || !agentId) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "Missing required parameters",
    }
  }

  try {
    // Get the GO API URL
    const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

    // Check if the GO API URL is missing
    if (!GO_API_URL) {
      throw new Error("Missing GO API URL")
    }

    // Delete the agent
    const response = await onFetch(`${GO_API_URL}/user/agent/${agentId}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
    })

    // Check if the response is ok
    if (!response.ok) {
      throw new Error(`Failed to delete agent: ${response.statusText}`)
    }

    // Return true if the agent deletes successfully
    return { success: true }
  } catch (error) {
    // Log the error
    console.error("Error deleting agent: ", error)

    // Return false if the agent fails to delete
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete agent",
    }
  }
}
