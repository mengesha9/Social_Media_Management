import { AGENT_API_STATUS_URL } from "@/constants/api"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"

export async function getUsersRunningAgents(userId: string) {
  try {
    const response = await fetchWithAuthServer(
      `${AGENT_API_STATUS_URL}?userId=${userId}`
    )

    if (!response.ok) {
      return { data: [], error: "Failed to fetch agent statuses" }
    }

    return { data: await response.json(), error: null }
  } catch (error) {
    return { data: [], error: "Failed to fetch agent statuses" }
  }
}
