"use server"

import { db } from "@/db"
import { AgentTypes } from "@/new-src/actions/types"
import { onFetch } from "@/new-src/actions/utils/onFetch"
import { agentsTable } from "@/new-src/db/schema/agent/agent-schema"
import { getServerEnvVar } from "@/new-src/utils/env"
import { desc, eq } from "drizzle-orm"

/**
 * Response structure for agent data operations
 * @interface AgentDataResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} data - Result data container
 * @property {AgentTypes.AgentSchema[]} data.agents - List of user's agents
 */
interface AgentDataResponse {
  success: boolean;
  error?: string;
  data: {
    agents: AgentTypes.AgentSchema[];
  };
}

/**
 * Response structure for agent status operations
 * @interface AgentStatusResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} data - Result data container
 * @property {AgentTypes.AgentStatusSchema} data.agentStatus - Map of agent IDs to their active status
 */
interface AgentStatusResponse {
  success: boolean;
  error?: string;
  data: {
    agentStatus: AgentTypes.AgentStatusSchema;
  };
}

/**
 * Response structure for agent control operations
 * @interface AgentControlResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 */
interface AgentControlResponse {
  success: boolean;
  error?: string;
}

/**
 * Retrieves all agents belonging to a specific user
 * 
 * @param {string} userId - User's unique identifier
 * @returns {Promise<AgentDataResponse>} List of user's agents
 */
export const getAgentsByUser = async (
  userId: string
): Promise<AgentDataResponse> => {
  // Validate required user ID
  if (!userId) {
    console.error("Missing required user ID for agent retrieval");
    return {
      success: false,
      error: "User ID is required",
      data: {
        agents: [],
      },
    };
  }

  try {
    // Fetch agents from database ordered by creation date (newest first)
    const agents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
      orderBy: desc(agentsTable.createdAt),
    });

    return {
      success: true,
      data: { agents },
    };
  } catch (error) {
    console.error("Error retrieving user agents:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to retrieve agents",
      data: { agents: [] },
    };
  }
};

/**
 * Fetches runtime status for a list of agents
 * Used to determine which agents are currently active/running
 * 
 * @param {AgentTypes.AgentSchema[]} agents - List of agents to check status for
 * @returns {Promise<AgentStatusResponse>} Map of agent IDs to their active status
 */
export const getAgentsStatus = async (
  agents: AgentTypes.AgentSchema[]
): Promise<AgentStatusResponse> => {
  // Validate agents parameter
  if (!agents || !Array.isArray(agents)) {
    console.error("Invalid or missing agents array");
    return {
      success: false,
      error: "Valid agents array is required",
      data: { agentStatus: {} },
    };
  }

  // Early return for empty agents list
  if (agents.length === 0) {
    return {
      success: true,
      data: { agentStatus: {} },
    };
  }

  try {
    // Extract agent IDs and format for API query
    const agentIds = agents.map(agent => agent.id);
    const queryString = agentIds.join(",");
    
    // Get API URL from environment
    const GO_API_URL = await getServerEnvVar("NEXT_PUBLIC_GO_API_URL");
    
    if (!GO_API_URL) {
      throw new Error("Missing GO_API_URL environment variable");
    }

    // Fetch status from API
    const response = await onFetch(
      `${GO_API_URL}/user/agents/status?agentIds=${queryString}`,
      {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      }
    );

    if (!response.ok) {
      throw new Error(`Status API failed with ${response.status}: ${response.statusText}`);
    }

    // Parse response JSON as status map
    const agentStatus = await response.json();

    return {
      success: true,
      data: { agentStatus },
    };
  } catch (error) {
    console.error("Error fetching agent status:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch agent status",
      data: { agentStatus: {} },
    };
  }
};

/**
 * Sends a command to start or stop an agent
 * 
 * @param {string} userId - User's unique identifier
 * @param {string} agentId - Agent's unique identifier
 * @param {string} action - Control action to perform ("start" or "stop")
 * @returns {Promise<AgentControlResponse>} Result of the control operation
 */
export const updateAgentStatus = async (
  userId: string,
  agentId: string,
  action: "start" | "stop"
): Promise<AgentControlResponse> => {
  // Validate required parameters
  if (!userId || !agentId || !action) {
    console.error("Missing required parameters for agent status update");
    return {
      success: false,
      error: "User ID, agent ID, and action are all required",
    };
  }

  try {
    // Get API URL from environment
    const GO_API_URL = await getServerEnvVar("NEXT_PUBLIC_GO_API_URL");
    
    if (!GO_API_URL) {
      throw new Error("Missing GO_API_URL environment variable");
    }

    // Send control command to API
    const response = await onFetch(
      `${GO_API_URL}/user/agent/${agentId}/${action}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }
    );

    if (!response.ok) {
      throw new Error(`Agent ${action} failed with ${response.status}: ${response.statusText}`);
    }

    return { success: true };
  } catch (error) {
    console.error(`Error ${action}ing agent:`, error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : `Failed to ${action} agent`,
    };
  }
};

/**
 * Permanently deletes an agent and its associated resources
 * 
 * @param {string} userId - User's unique identifier
 * @param {string} agentId - Agent's unique identifier
 * @returns {Promise<AgentControlResponse>} Result of the delete operation
 */
export const deleteAgent = async (
  userId: string,
  agentId: string
): Promise<AgentControlResponse> => {
  // Validate required parameters
  if (!userId || !agentId) {
    console.error("Missing required parameters for agent deletion");
    return {
      success: false,
      error: "User ID and agent ID are required",
    };
  }

  try {
    // Get API URL from environment
    const GO_API_URL = await getServerEnvVar("NEXT_PUBLIC_GO_API_URL");
    
    if (!GO_API_URL) {
      throw new Error("Missing GO_API_URL environment variable");
    }

    // Send delete request to API
    const response = await onFetch(
      `${GO_API_URL}/user/agent/${agentId}`,
      {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
      }
    );

    if (!response.ok) {
      throw new Error(`Agent deletion failed with ${response.status}: ${response.statusText}`);
    }

    return { success: true };
  } catch (error) {
    console.error("Error deleting agent:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete agent",
    };
  }
};
