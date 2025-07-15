import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

export async function getBrigs(agentId: string) {
  try {
    const response = await fetchWithAuthClient(`/api/agent/${agentId}/brigs`)

    if (!response.ok) {
      const errorData = await response.json()
      return { data: null, error: errorData.error || "Failed to fetch brigs" }
    }

    const result = await response.json()
    return { data: result.data, error: null }
  } catch (error) {
    return { data: null, error: "Failed to fetch brigs" }
  }
}
