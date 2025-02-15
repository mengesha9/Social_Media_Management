import { useMutation, useQueryClient } from "@tanstack/react-query"
import { agentApiSchema } from "../lib/schemas"
import { z } from "zod"
import { useAuth } from "@/context/auth-provider"

type ResponseType = {
  message: string
  agentId: string
  success: boolean
}

type RequestType = {
  json: z.infer<typeof agentApiSchema>
}

// Call the agent API to create an agent
const createAgentAPI = async (
  data: z.infer<typeof agentApiSchema>,
  userId: string
): Promise<string> => {
  const response = await fetch(
    "http://agents.localhost.com:8080/user/agent/create",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-User-ID": userId,
      },
      body: JSON.stringify(data),
    }
  )

  if (!response.ok) {
    throw new Error(`Failed to create agent: ${response.statusText}`)
  }

  const result = await response.json()
  return result.agentId
}

const stopAgentAPI = async (agentId: string, userId: string): Promise<void> => {
  const response = await fetch(
    `http://agents.localhost.com:8080/user/agent/${agentId}/stop`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-User-ID": userId,
      },
    }
  )

  if (!response.ok) {
    throw new Error(`Failed to stop agent: ${response.statusText}`)
  }
}

const startAgentAPI = async (
  agentId: string,
  userId: string,
  config: z.infer<typeof agentApiSchema>
): Promise<void> => {
  const response = await fetch(
    `http://agents.localhost.com:8080/user/agent/${agentId}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-User-ID": userId,
      },
      body: JSON.stringify(config),
    }
  )

  if (!response.ok) {
    throw new Error(`Failed to start agent: ${response.statusText}`)
  }
}

/**
 * Custom hook to create an agent.
 * Uses the new backend endpoint that handles both agent creation and Firebase storage.
 */
export const useCreateAgent = () => {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  const mutation = useMutation<ResponseType, Error, RequestType>({
    mutationFn: async ({ json }) => {
      if (!user?.uid) {
        throw new Error("User not authenticated")
      }

      const agentId = await createAgentAPI(json, user.uid)

      return {
        success: true,
        agentId,
        message: "Agent created successfully",
      }
    },
    onSuccess: () => {
      // Invalidate agents query to refetch the list
      queryClient.invalidateQueries({ queryKey: ["agents"] })
    },
  })

  return mutation
}

/**
 * Custom hook to update an agent's status.
 */
export const useUpdateAgentStatus = () => {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  const mutation = useMutation<
    { message: string; success: boolean },
    Error,
    {
      id: string
      agentId: string
      runningState: "running" | "stopped" | "error"
      agentConfig?: z.infer<typeof agentApiSchema>
    }
  >({
    mutationFn: async ({ agentId, runningState, agentConfig }) => {
      if (!user?.uid) {
        throw new Error("User not authenticated")
      }

      if (runningState === "stopped") {
        await stopAgentAPI(agentId, user.uid)
      } else if (runningState === "running" && agentConfig) {
        await startAgentAPI(agentId, user.uid, agentConfig)
      }

      return { success: true, message: "Agent status updated successfully" }
    },
    onSuccess: (_, variables) => {
      // Invalidate specific agent query and agents list
      queryClient.invalidateQueries({ queryKey: ["agents"] })
      queryClient.invalidateQueries({ queryKey: ["agent", variables.id] })
    },
  })

  return mutation
}

/**
 * Custom hook to update an agent's configuration.
 */
export const useUpdateAgent = () => {
  const queryClient = useQueryClient()
  const { user } = useAuth()

  const mutation = useMutation<
    { message: string; success: boolean },
    Error,
    { id: string; json: z.infer<typeof agentApiSchema> }
  >({
    mutationFn: async ({ id, json }) => {
      if (!user?.uid) {
        throw new Error("User not authenticated")
      }

      const response = await fetch(
        `http://agents.localhost.com:8080/user/agent/${id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-User-ID": user.uid,
          },
          body: JSON.stringify(json),
        }
      )

      if (!response.ok) {
        throw new Error(`Failed to update agent: ${response.statusText}`)
      }

      return response.json()
    },
    onSuccess: (_, variables) => {
      // Invalidate specific agent query and agents list
      queryClient.invalidateQueries({ queryKey: ["agents"] })
      queryClient.invalidateQueries({ queryKey: ["agent", variables.id] })
    },
  })

  return mutation
}
