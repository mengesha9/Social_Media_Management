/**
 * Client-side agent actions
 * High-level actions that can be called from components
 */

import { createClientAbortController } from "./helpers/agents";
import { AgentMutations } from "./mutations";

/**
 * Start an agent with proper error handling and timeout
 */
export const startAgent = async (
  userId: string,
  agentId: string,
  signal?: AbortSignal,
  timeoutMs?: number
): Promise<{ success: boolean; error?: string; maxReached?: boolean }> => {
  let controllerObj = undefined
  if (!signal) {
    controllerObj = createClientAbortController(timeoutMs)
    signal = controllerObj.signal
  }

  try {
    const response = await AgentMutations.postAgentStatus(
      userId,
      agentId,
      "start",
      signal
    )

    if (!response.success) {
      return {
        success: false,
        error: response.error || "Failed to start agent",
      }
    }

    return {
      success: true,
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
    const response = await AgentMutations.postAgentStatus(
      userId,
      agentId,
      "stop",
      signal
    )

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

export const deleteAgent = async (
  userId: string,
  agentId: string,
  signal?: AbortSignal,
  timeoutMs?: number
): Promise<{ success: boolean; error?: string }> => {
  let controllerObj = undefined
  if (!signal) {
    controllerObj = createClientAbortController(timeoutMs)
    signal = controllerObj.signal
  }

  try {
    const response = await AgentMutations.deleteAgent(userId, agentId, signal)

    if (!response.success) {
      return {
        success: false,
        error: response.error || "Failed to delete agent",
      }
    }

    return {
      success: true,
    }
  } catch (error) {
    console.error("Error deleting agent:", error)
    if (controllerObj) {
      controllerObj.clear()
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete agent",
    }
  }
}
