import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { AGENT_SUBMIT_ANALYTICS_JOB_URL } from "@/constants/api"

export async function submitAnalyticsJob(agentId: string, username: string) {
  // not going to do any validation, because this will only ever be called internally

  const res = await fetchWithAuthServer(
    AGENT_SUBMIT_ANALYTICS_JOB_URL(agentId, username),
    {
      method: "POST",
    }
  )
  if (!res.ok) {
    return {
      data: null,
      error: "Failed to submit analytics job",
    }
  }

  return {
    data: true,
    error: null,
  }
}
