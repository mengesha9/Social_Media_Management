import { fetchWithAuthServer } from "@/lib/utils/supabase/fetchWithAuthServer"

const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

export async function getUsersRunningAgents(userId: string) {
  if (!GO_API_URL) {
    return { data: [], error: "GO_API_URL is not defined" }
  }

  try {
    const response = await fetchWithAuthServer(
      `${GO_API_URL}/user/agents/status?userId=${userId}`
    )

    if (!response.ok) {
      return { data: [], error: "Failed to fetch agent statuses" }
    }

    return { data: await response.json(), error: null }
  } catch (error) {
    return { data: [], error: "Failed to fetch agent statuses" }
  }
}
