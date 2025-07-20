"use server"

import { AGENT_API_OVERALL_FEEDBACK_URL } from "@/constants/api"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"

export async function submitOverallFeedback(feedback: string, agentId: string) {
  try {
    const res = await fetchWithAuthServer(AGENT_API_OVERALL_FEEDBACK_URL, {
      method: "POST",
      body: JSON.stringify({ feedback, agentId }),
      headers: {
        "Content-Type": "application/json",
      },
    })
    if (!res.ok) {
      return { error: "Failed to submit overall feedback" }
    }
    return { error: null }
  } catch (error) {
    console.error("Error submitting overall feedback", error)
    return { error: "Error submitting overall feedback" }
  }
}
