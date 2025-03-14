import { useMutation, useQueryClient } from "@tanstack/react-query"
import useUser from "@/hooks/use-user"
import { useAgents } from "./use-agents"
import { toast } from "@/hooks/use-toast"

type ResponseType = {
  success: boolean
}

type RequestType = {
  agentId: string
}

const deleteAgentAPI = async (
  agentId: string,
  userId: string
): Promise<ResponseType> => {
  console.log("Deleting agent", agentId, userId)
  const response = await fetch(
    `http://agents.localhost.com:8080/user/agent/${agentId}`,
    {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-User-ID": userId,
      },
    }
  )

  if (!response.ok) {
    throw new Error(`Failed to delete agent: ${response.statusText}`)
  }

  const result = await response.json()
  if (!result.success) {
    throw new Error("Failed to delete agent: Operation unsuccessful")
  }

  console.log("Agent deleted", result)
  return result
}

export const useDeleteAgent = () => {
  const queryClient = useQueryClient()
  const { user } = useUser()
  const { removeAgent } = useAgents()

  const mutation = useMutation<ResponseType, Error, RequestType>({
    mutationFn: async ({ agentId }) => {
      if (!user?.id) {
        throw new Error("User not authenticated")
      }

      return await deleteAgentAPI(agentId, user.id)
    },
    onMutate: async ({ agentId }) => {
      removeAgent(agentId)
      window.location.reload()
    },
    onSuccess: () => {
      toast({
        title: "Agent deleted",
        description: "The agent has been deleted successfully.",
      })
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: ["agents"] })

      toast({
        title: "Error deleting agent",
        description: error.message,
        variant: "destructive",
      })
    },
  })

  return mutation
}
