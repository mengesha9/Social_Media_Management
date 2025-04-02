import { useMutation } from "@tanstack/react-query"

/**
 * Custom hook to update an agent's advanced settings.
 *
 * @returns {object} - The mutation object containing the mutation function, loading state, and error state.
 */

// Define the types for our mutation
interface UpdateAdvanceBody {
  model?: string
  suggestedReplies?: boolean
  postRange?: {
    min: number
    max: number
  }
}

interface UpdateAdvanceParams {
  agentId: string
}

interface MutationVariables {
  json: UpdateAdvanceBody
  param: UpdateAdvanceParams
}

interface MutationResponse {
  success: boolean
  message: string
}

export const useUpdateAdvance = () => {
  const mutation = useMutation<MutationResponse, Error, MutationVariables>({
    mutationFn: async ({ json, param }) => {
      const response = await fetch(
        `/api/agent/update-advance/${param.agentId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(json),
        }
      )

      if (!response.ok) {
        throw new Error("Failed to update advanced settings")
      }

      return response.json()
    },
  })

  return mutation
}
