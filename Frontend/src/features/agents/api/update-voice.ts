import { useMutation } from "@tanstack/react-query"

/**
 * Custom hook to update an agent's voice data.
 *
 * @returns {object} - The mutation object containing the mutation function, loading state, and error state.
 */

// Define the types for our mutation
interface UpdateVoiceBody {
  adjectives?: string[]
  knowledge?: string[]
  topics?: string[]
  style?: string[]
  template?: boolean
  terms?: boolean
}

interface UpdateVoiceParams {
  agentId: string
}

interface MutationVariables {
  json: UpdateVoiceBody
  param: UpdateVoiceParams
}

interface MutationResponse {
  success: boolean
  message: string
}

export const useUpdateVoice = () => {
  const mutation = useMutation<MutationResponse, Error, MutationVariables>({
    mutationFn: async ({ json, param }) => {
      const response = await fetch(`/api/agent/update-voice/${param.agentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(json),
      })

      if (!response.ok) {
        throw new Error("Failed to update voice information")
      }

      return response.json()
    },
  })

  return mutation
}
