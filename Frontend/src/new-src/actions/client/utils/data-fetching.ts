import { postAgentStatus } from "../agents"
import { createClientAbortController } from "../helpers/agents"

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

  console.log("startAgent", userId, agentId, signal)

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
