import { useMutation } from "@tanstack/react-query"

/**
 * Custom hook to update an agent's background data.
 *
 * @returns {object} - The mutation object containing the mutation function, loading state, and error state.
 */

// Define the types for our mutation
interface UpdateBackgroundBody {
  linkedIn?: string
  website?: string
}

interface UpdateBackgroundParams {
  agentId: string
}

interface MutationVariables {
  json: UpdateBackgroundBody
  param: UpdateBackgroundParams
}

interface MutationResponse {
  success: boolean
  message: string
}

export const useUpdateBackground = () => {
  const mutation = useMutation<MutationResponse, Error, MutationVariables>({
    mutationFn: async ({ json, param }) => {
      const response = await fetch(
        `/api/agent/update-background/${param.agentId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(json),
        }
      )

      if (!response.ok) {
        throw new Error("Failed to update background information")
      }

      return response.json()
    },
  })

  return mutation
}
