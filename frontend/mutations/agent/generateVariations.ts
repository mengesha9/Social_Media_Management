"use server"

import {
  CREATE_POST_URL,
  GENERATE_REPLY_VARIATIONS_URL,
  GENERATE_QUOTE_VARIATIONS_URL,
} from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { agentsTable, InferSelectModel } from "@squib/db"

interface Variation {
  post?: string
  reply?: string
  quote?: string
  content?: string
  thought: string
  style?: string
  objectives?: string[]
  lengthType?: "shorter" | "standard" | "longer"
}

export async function generateVariations(
  agentId: string,
  content: string,
  actionType: "post" | "reply" | "quote",
  actionId?: string,
  generateAIImages?: boolean,
  aiImageCount?: number,
  aiImageModel?: "dall-e-3" | "gpt-image-1" | "flux-pro" | "flux-dev" | "flux-schnell",
  customImagePrompt?: string,
): Promise<{ data: Variation[] | null; error: string | null }> {
  try {
    const { data: userData, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !userData) {
      return {
        data: null,
        error: "User not found",
      }
    }

    const foundAgent = userData.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )
    if (!foundAgent) {
      return {
        data: null,
        error: "Agent not found",
      }
    }

    // Determine which URL and request body to use based on action type
    let url: string
    let requestBody: any

    switch (actionType) {
      case "post":
        if (!actionId) {
          return {
            data: null,
            error: "Action ID is required for post variations",
          }
        }
        url = CREATE_POST_URL
        requestBody = {
          agentId: agentId,
          text: content,
          imageIds: [],
          generateVariations: true,
          actionId: actionId,
          generateAIImages: generateAIImages || false,
          aiImageCount: aiImageCount || 1,
          aiImageModel: aiImageModel || "dall-e-3",
          customImagePrompt: customImagePrompt || "",
        }
        break
      case "reply":
        if (!actionId) {
          return {
            data: null,
            error: "Action ID is required for reply variations",
          }
        }
        url = GENERATE_REPLY_VARIATIONS_URL
        requestBody = {
          agentId: agentId,
          actionId: actionId,
          existingContent: content,
        }
        break
      case "quote":
        if (!actionId) {
          return {
            data: null,
            error: "Action ID is required for quote variations",
          }
        }
        url = GENERATE_QUOTE_VARIATIONS_URL
        requestBody = {
          agentId: agentId,
          actionId: actionId,
          existingContent: content,
        }
        break
      default:
        return {
          data: null,
          error: `Unsupported action type: ${actionType}`,
        }
    }

    const response = await fetchWithAuthServer(url, {
      method: "POST",
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text()
      return {
        data: null,
        error: errorText || "Failed to generate variations",
      }
    }

    const result = await response.json()

    // Handle different response formats based on action type
    if (result.success) {
      let variations: Variation[] | null = null

      if (actionType === "post" && result.post && result.post.variations) {
        variations = result.post.variations
      } else if (actionType === "reply" && result.reply && result.reply.variations) {
        variations = result.reply.variations
      } else if (actionType === "quote" && result.quote && result.quote.variations) {
        variations = result.quote.variations
      }

      if (variations) {
        return {
          data: variations,
          error: null,
        }
      } else {
        return {
          data: null,
          error: "No variations returned",
        }
      }
    } else {
      return {
        data: null,
        error: `Failed to create ${actionType} with variations`,
      }
    }
  } catch (error) {
    return {
      data: null,
      error: "Failed to generate variations",
    }
  }
}
