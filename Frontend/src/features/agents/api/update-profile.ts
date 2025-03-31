import { useMutation } from "@tanstack/react-query"

/**
 * Custom hook to update an agent's profile data.
 *
 * @returns {object} - The mutation object containing the mutation function, loading state, and error state.
 */

// Define the types for our mutation
interface UpdateProfileBody {
  name?: string
  bio?: string[]
  system?: string
  lore?: string[]
  postExamples?: string[]
}

interface UpdateProfileParams {
  agentId: string
}

interface MutationVariables {
  json: UpdateProfileBody
  param: UpdateProfileParams
}

interface MutationResponse {
  success: boolean
  message: string
}

export const useUpdateProfile = () => {
  const mutation = useMutation<MutationResponse, Error, MutationVariables>({
    mutationFn: async ({ json, param }) => {
      const response = await fetch(
        `/api/agent/update-profile/${param.agentId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(json),
        }
      )

      if (!response.ok) {
        throw new Error("Failed to update profile information")
      }

      return response.json()
    },
  })

  return mutation
}
