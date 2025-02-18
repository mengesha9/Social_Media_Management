import { useMutation, useQueryClient } from "@tanstack/react-query"
import useUser from "@/hooks/use-user"
import {
  CreateAgentRequest,
  AgentResponse,
  UpdateAgentStatusRequest,
  UpdateAgentRequest,
} from "@/lib/types/agent"

const createAgentAPI = async (
  data: CreateAgentRequest,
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

/**
 * Custom hook to create an agent.
 * Uses the new schema-aligned structure for agent creation.
 */
export const useCreateAgent = () => {
  const queryClient = useQueryClient()
  const { user } = useUser()

  const mutation = useMutation<AgentResponse, Error, CreateAgentRequest>({
    mutationFn: async (data) => {
      if (!user?.id) {
        throw new Error("User not authenticated")
      }

      const agentId = await createAgentAPI(data, user.id)

      return {
        success: true,
        agentId,
        message: "Agent created successfully",
      }
    },
    onSuccess: () => {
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
  const { user } = useUser()

  const mutation = useMutation<AgentResponse, Error, UpdateAgentStatusRequest>({
    mutationFn: async ({ agentId, runningState, config }) => {
      if (!user?.id) {
        throw new Error("User not authenticated")
      }

      const response = await fetch(
        `http://agents.localhost.com:8080/user/agent/${agentId}/${runningState}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-User-ID": user.id,
          },
          body: config ? JSON.stringify(config) : undefined,
        }
      )

      if (!response.ok) {
        throw new Error(`Failed to update agent status: ${response.statusText}`)
      }

      return { success: true, message: "Agent status updated successfully" }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["agents"] })
      queryClient.invalidateQueries({ queryKey: ["agent", variables.agentId] })
    },
  })

  return mutation
}

/**
 * Custom hook to update an agent's configuration.
 */
export const useUpdateAgent = () => {
  const queryClient = useQueryClient()
  const { user } = useUser()

  const mutation = useMutation<AgentResponse, Error, UpdateAgentRequest>({
    mutationFn: async ({ agentId, data }) => {
      if (!user?.id) {
        throw new Error("User not authenticated")
      }

      const response = await fetch(
        `http://agents.localhost.com:8080/user/agent/${agentId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-User-ID": user.id,
          },
          body: JSON.stringify(data),
        }
      )

      if (!response.ok) {
        throw new Error(`Failed to update agent: ${response.statusText}`)
      }

      return response.json()
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["agents"] })
      queryClient.invalidateQueries({ queryKey: ["agent", variables.agentId] })
    },
  })

  return mutation
}
