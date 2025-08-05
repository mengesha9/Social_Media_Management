"use server"

import { CREATE_POST_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"

interface Variation {
  post?: string
  reply?: string
  quote?: string
  thought: string
  style?: string
  objectives?: string[]
  lengthType?: "shorter" | "standard" | "longer"
}

export async function generateVariations(
  agentId: string,
  content: string,
  actionType: "post" | "reply" | "quote"
): Promise<{ data: Variation[] | null; error: string | null }> {
  try {
    const { data: userData, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !userData) {
      return {
        data: null,
        error: "User not found",
      }
    }

    const foundAgent = userData.agents.find((agent) => agent.id === agentId)
    if (!foundAgent) {
      return {
        data: null,
        error: "Agent not found",
      }
    }

    const response = await fetchWithAuthServer(CREATE_POST_URL, {
      method: "POST",
      body: JSON.stringify({
        agentId: agentId,
        text: content,
        imageIds: [],
        generateVariations: true,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error("Error generating variations:", errorText)
      return {
        data: null,
        error: "Failed to generate variations",
      }
    }

    const result = await response.json()
    
    if (result.success && result.post && result.post.variations) {
      return {
        data: result.post.variations,
        error: null,
      }
    } else if (result.success) {
      return {
        data: null,
        error: "No variations returned",
      }
    } else {
      return {
        data: null,
        error: "Failed to create post with variations",
      }
    }
  } catch (error) {
    console.error("Error in generateVariations:", error)
    return {
      data: null,
      error: "Failed to generate variations",
    }
  }
}