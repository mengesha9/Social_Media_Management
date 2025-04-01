/**
 * Client-side agent actions
 * High-level actions that can be called from components
 */

import { createClientAbortController } from "./helpers/agents"
import { AgentMutations } from "./mutations"

/**
 * Start or stop an agent
 * @param userId User ID
 * @param agentId Agent ID to modify
 * @param action Action to perform (start or stop)
 * @param signal Optional AbortSignal for cancellation
 * @returns Result of the operation
 */
export const postAgentStatus = async (
  userId: string,
  agentId: string,
  action: "start" | "stop",
  signal?: AbortSignal
): Promise<{
  success: boolean
  error?: string
}> => {
  return await AgentMutations.postAgentStatus(userId, agentId, action, signal)
}

/**
 * Start an agent with proper error handling and timeout
 */
export const startAgent = async (
  userId: string,
  agentId: string,
  signal?: AbortSignal,
  timeoutMs?: number
) => {
  let controllerObj = undefined
  if (!signal) {
    controllerObj = createClientAbortController(timeoutMs)
    signal = controllerObj.signal
  }

  try {
    const response = await postAgentStatus(userId, agentId, "start", signal)

    if (!response.success) {
      return {
        success: false,
        error: response.error || "Failed to start agent",
      }
    }

    return {
      success: true,
      response,
    }
  } catch (error) {
    console.error("Error starting agent:", error)
    if (controllerObj) {
      controllerObj.clear()
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to start agent",
    }
  }
}

/**
 * Stop an agent with proper error handling and timeout
 */
export const stopAgent = async (
  userId: string,
  agentId: string,
  signal?: AbortSignal,
  timeoutMs?: number
) => {
  let controllerObj = undefined
  if (!signal) {
    controllerObj = createClientAbortController(timeoutMs)
    signal = controllerObj.signal
  }

  try {
    const response = await postAgentStatus(userId, agentId, "stop", signal)

    if (!response.success) {
      return {
        success: false,
        error: response.error || "Failed to stop agent",
      }
    }

    return {
      success: true,
      response,
    }
  } catch (error) {
    console.error("Error stopping agent:", error)
    if (controllerObj) {
      controllerObj.clear()
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to stop agent",
    }
  }
}
