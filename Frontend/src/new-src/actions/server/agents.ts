"use server"

import { Agent, AgentStatus } from "@/new-src/actions/types/agent"
import { validateServerEnvVars } from "@/new-src/server/utils/env"
import { createEmptyAgentResponse } from "./helpers/agents"
import * as AgentQueries from "./queries/agents"
import { handleActionError } from "./utils/handle-error"

export const getAgents = async (
  userId: string,
  signal?: AbortSignal
): Promise<{
  success: boolean
  error?: string
  agents: Agent[]
  agentStatus: AgentStatus
}> => {
  try {
    // Validate environment variables
    await validateServerEnvVars()
    
    // Validate userId - try without using the validator function directly since it's type changed
    if (!userId) {
      return {
        success: false,
        error: "User ID is required",
        agents: [],
        agentStatus: {},
      }
    }

    // Directly query only the agents for the user
    const agents = await AgentQueries.getAgentsByUserId(userId, signal)

    // If the user has no agents, return an empty array
    if (agents.length === 0) {
      return await createEmptyAgentResponse()
    }

    // Get the agent IDs
    const agentIds = agents.map((agent) => agent.id)

    // Fetch the agent status
    const agentStatus = await AgentQueries.fetchAgentStatus(userId, agentIds, signal)

    // Return the agents and the agent status
    return {
      success: true,
      agents,
      agentStatus,
    }
  } catch (error) {
    // Check if the error was due to an aborted request
    if (error instanceof Error && error.name === 'AbortError') {
      return {
        success: false,
        error: "Request was aborted",
        agents: [],
        agentStatus: {},
      }
    }
    
    return await handleActionError(error, { agents: [], agentStatus: {} })
  }
}
