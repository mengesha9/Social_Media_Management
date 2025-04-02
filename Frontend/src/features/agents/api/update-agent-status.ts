import { useMutation } from "@tanstack/react-query"
import { agentApiSchema } from "@/features/agents/lib/schemas"
import { z } from "zod"
import { apiService } from "@/lib/api"
import { UserAgentCreateRequest } from "@/lib/api/types"
import { transformMessageExamples } from "@/lib/utils/build/transformToCharacterSchema"

type ResponseType = {
  message: string
  success: boolean
}

type RequestType = {
  id: string
  agentId: string
  runningState: "running" | "stopped" | "error" | "disabled"
  agentConfig?: z.infer<typeof agentApiSchema>
}

const startAgent = async (config: z.infer<typeof agentApiSchema>) => {
  try {
    // Extract the character data from the config
    const characterData = config.data

    // Create the API config with required fields
    const apiConfig: UserAgentCreateRequest = {
      name: characterData.name,
      // Include all required fields from characterData
      // This matches the structure expected by the API
      clients: characterData.clients || [],
      plugins: characterData.plugins || [],
      topics: characterData.topics || [],
      system: characterData.system || "",
      adjectives: characterData.adjectives || [],
      style: characterData.style || { all: [], chat: [], post: [] },
      modelProvider: characterData.modelProvider || "together",
      settings: {
        ...characterData.settings,
        TWITTER_DRY_RUN: "false", // Add missing required field
      },
      bio: characterData.bio || [],
      lore: characterData.lore || [],
      knowledge: characterData.knowledge || [],
      messageExamples: transformMessageExamples(
        Array.isArray(characterData.messageExamples)
          ? [characterData.messageExamples?.flat() || []]
          : [[]]
      ),
      postExamples: characterData.postExamples || [],
      linkedin: characterData.linkedIn || "",
      website: characterData.website || "",
    }

    const response = await apiService.agent.create(apiConfig)

    // Handle different response formats
    if (response.agentId) {
      return response.agentId
    } else if (response.data) {
      return typeof response.data === "string"
        ? response.data
        : response.id || ""
    } else if (response.id) {
      return response.id
    } else {
      throw new Error("No agent ID returned from API")
    }
  } catch (error) {
    console.error("Error starting agent:", error)
    throw error
  }
}

const stopAgent = async (agentId: string) => {
  try {
    await apiService.agent.delete(agentId)
    return { success: true }
  } catch (error) {
    console.error("Error stopping agent:", error)
    throw error
  }
}

const updateFirebaseStatus = async (
  id: string,
  runningState: string,
  agentId: string
) => {
  const response = await fetch(`/api/agent/agents/${id}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      runningState,
      agentId,
      status: {
        active: runningState === "running",
        lastActive: new Date().toISOString(),
      },
    }),
  })
  if (!response.ok) {
    throw new Error("Failed to update agent status")
  }
  return response.json()
}

export const useUpdateAgentStatus = () => {
  const mutation = useMutation<ResponseType, Error, RequestType>({
    mutationFn: async ({ id, agentId, runningState, agentConfig }) => {
      try {
        // First stop the agent if it's running
        if (agentId) {
          await stopAgent(agentId)
          // Update Firebase to show agent is stopped
          await updateFirebaseStatus(id, "disabled", "")
        }

        // If we're starting the agent
        if (runningState === "running" && agentConfig) {
          // Start the container and get the new agent ID
          const newAgentId = await startAgent(agentConfig)
          console.log("Got new agent ID:", newAgentId)

          // Then update Firebase status with the new agent ID
          await updateFirebaseStatus(id, runningState, newAgentId)

          return {
            message: "Agent updated and started successfully",
            success: true,
          }
        }

        // If we're just stopping the agent, we've already updated Firebase above
        return { message: "Agent stopped successfully", success: true }
      } catch (error) {
        console.error("Error in update agent status:", error)
        // Ensure agent is marked as disabled in Firebase if there's an error
        if (id) {
          try {
            await updateFirebaseStatus(id, "disabled", "")
          } catch (firebaseError) {
            console.error("Error updating Firebase status:", firebaseError)
          }
        }
        throw error
      }
    },
  })

  return mutation
}
