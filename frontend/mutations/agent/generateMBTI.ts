"use server"

import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { AGENT_GENERATE_MBTI_URL } from "@/constants/api"

export async function generateMBTI(agentId: string) {
  console.log("[FRONTEND] === Starting MBTI Generation Mutation ===")
  console.log("[FRONTEND] Agent ID:", agentId)
  console.log("[FRONTEND] API URL:", AGENT_GENERATE_MBTI_URL)

  try {
    console.log("[FRONTEND] Getting user info...")

    // Get user info to verify ownership
    const { data: userInfo, error: userError } = await getUserInfo()

    console.log("[FRONTEND] User info result:", {
      hasData: !!userInfo,
      hasError: !!userError,
      error: userError,
      userId: userInfo?.id,
    })

    if (userError || !userInfo) {
      console.log("[FRONTEND] User not authenticated")
      return { data: null, error: "User not authenticated" }
    }

    console.log(
      "[FRONTEND] User agents:",
      userInfo.agents?.map((a) => a.id)
    )

    // Check if user owns this agent
    const userAgentIds = userInfo.agents.map((agent) => agent.id)
    if (!userAgentIds.includes(agentId)) {
      console.log("[FRONTEND] User does not own agent")
      return { data: null, error: "Unauthorized access to agent" }
    }

    console.log("[FRONTEND] Authorization successful, making API request...")

    const requestBody = {
      userId: userInfo.id,
      characterId: agentId,
      userName: userInfo.fullName,
    }

    console.log("[FRONTEND] Request body:", requestBody)

    // Call express API to generate MBTI
    const response = await fetchWithAuthServer(AGENT_GENERATE_MBTI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    console.log("[FRONTEND] API response status:", response.status)
    console.log("[FRONTEND] API response ok:", response.ok)
    console.log(
      "[FRONTEND] API response headers:",
      Object.fromEntries(response.headers.entries())
    )

    if (!response.ok) {
      console.log("[FRONTEND] API request failed, parsing error...")

      let errorMessage = "Failed to generate MBTI assessment"
      try {
        const errorData = await response.json()
        console.log("[FRONTEND] Error response JSON:", errorData)
        errorMessage = errorData.error || errorMessage
      } catch (parseError) {
        console.log("[FRONTEND] Failed to parse error JSON, trying text...")
        // If response is not JSON, try to get text
        try {
          const errorText = await response.text()
          console.log("[FRONTEND] Error response text:", errorText)
          errorMessage =
            errorText || `HTTP ${response.status}: ${response.statusText}`
        } catch (textError) {
          console.log("[FRONTEND] Failed to parse error text:", textError)
          errorMessage = `HTTP ${response.status}: ${response.statusText}`
        }
      }

      console.log("[FRONTEND] Final error message:", errorMessage)
      return { data: null, error: errorMessage }
    }

    console.log("[FRONTEND] API request successful, parsing response...")

    const result = await response.json()
    console.log("[FRONTEND] Success response:", result)

    return { data: result.data, error: null }
  } catch (error) {
    console.error("[FRONTEND] Exception in generateMBTI:", error)
    console.error("[FRONTEND] Error type:", typeof error)
    console.error(
      "[FRONTEND] Error message:",
      error instanceof Error ? error.message : String(error)
    )
    console.error(
      "[FRONTEND] Error stack:",
      error instanceof Error ? error.stack : "No stack trace"
    )

    return { data: null, error: "Failed to generate MBTI assessment" }
  }
}
