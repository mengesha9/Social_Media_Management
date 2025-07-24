"use server"

import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { AGENT_GENERATE_MBTI_URL } from "@/constants/api"

export async function generateMBTI(agentId: string) {
  console.log("[generateMBTI] === Starting MBTI Generation Mutation ===")
  console.log("[generateMBTI] Agent ID:", agentId)
  console.log("[generateMBTI] API URL:", AGENT_GENERATE_MBTI_URL)

  try {
    console.log("[generateMBTI] Getting user info...")

    // Get user info to verify ownership
    const { data: userInfo, error: userError } = await getUserInfo({ withAgents: true })

    console.log("[generateMBTI] User info result:", {
      hasData: !!userInfo,
      hasError: !!userError,
      error: userError,
      userId: userInfo?.id,
    })

    if (userError || !userInfo) {
      console.log("[generateMBTI] User not authenticated")
      return { data: null, error: "User not authenticated" }
    }

    console.log(
      "[generateMBTI] User agents:",
      userInfo.agents?.map((a) => a.id)
    )

    // Check if user owns this agent
    const userAgentIds = userInfo.agents.map((agent) => agent.id)
    if (!userAgentIds.includes(agentId)) {
      console.log("[generateMBTI] User does not own agent")
      return { data: null, error: "Unauthorized access to agent" }
    }

    console.log("[generateMBTI] Authorization successful, making API request...")

    const requestBody = {
      userId: userInfo.id,
      agentId: agentId,
      userName: userInfo.fullName,
    }

    console.log("[generateMBTI] Request body:", requestBody)

    // Call express API to generate MBTI
    const response = await fetchWithAuthServer(AGENT_GENERATE_MBTI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    console.log("[generateMBTI] API response status:", response.status)
    console.log("[generateMBTI] API response ok:", response.ok)
    console.log(
      "[generateMBTI] API response headers:",
      Object.fromEntries(response.headers.entries())
    )

    if (!response.ok) {
      console.log("[generateMBTI] API request failed, parsing error...")

      let errorMessage = "Failed to generate MBTI assessment"
      try {
        const errorData = await response.json()
        console.log("[generateMBTI] Error response JSON:", errorData)
        errorMessage = errorData.error || errorMessage
      } catch (parseError) {
        console.log("[generateMBTI] Failed to parse error JSON, trying text...")
        // If response is not JSON, try to get text
        try {
          const errorText = await response.text()
          console.log("[generateMBTI] Error response text:", errorText)
          errorMessage =
            errorText || `HTTP ${response.status}: ${response.statusText}`
        } catch (textError) {
          console.log("[generateMBTI] Failed to parse error text:", textError)
          errorMessage = `HTTP ${response.status}: ${response.statusText}`
        }
      }

      console.log("[generateMBTI] Final error message:", errorMessage)
      return { data: null, error: errorMessage }
    }

    console.log("[generateMBTI] API request successful, parsing response...")

    const result = await response.json()
    console.log("[generateMBTI] Success response:", result)

    return { data: result.data, error: null }
  } catch (error) {
    console.error("[generateMBTI] Exception in generateMBTI:", error)
    console.error("[generateMBTI] Error type:", typeof error)
    console.error(
      "[generateMBTI] Error message:",
      error instanceof Error ? error.message : String(error)
    )
    console.error(
      "[generateMBTI] Error stack:",
      error instanceof Error ? error.stack : "No stack trace"
    )

    return { data: null, error: "Failed to generate MBTI assessment" }
  }
}
