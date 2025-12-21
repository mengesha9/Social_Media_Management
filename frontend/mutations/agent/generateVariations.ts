"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createServerTRPCClient } from "@/lib/trpc/server"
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
  actionType: "post" | "reply" | "quote" | "dm",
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

    const trpc = await createServerTRPCClient()
    let result: any

    try {
      switch (actionType) {
        case "post":
          if (!actionId) {
            return {
              data: null,
              error: "Action ID is required for post variations",
            }
          }
          result = await trpc.sigma.createPost.mutate({
            agentId: agentId,
            text: content,
            imageIds: [],
            generateVariations: true,
            actionId: actionId,
            generateAIImages: generateAIImages || false,
            aiImageCount: aiImageCount || 1,
            aiImageModel: aiImageModel || "dall-e-3",
            customImagePrompt: customImagePrompt || "",
          })
          break
        case "reply":
          if (!actionId) {
            return {
              data: null,
              error: "Action ID is required for reply variations",
            }
          }
          result = await trpc.sigma.generateReplyVariations.mutate({
            agentId: agentId,
            actionId: actionId,
            existingContent: content,
          })
          break
        case "quote":
          if (!actionId) {
            return {
              data: null,
              error: "Action ID is required for quote variations",
            }
          }
          result = await trpc.sigma.generateQuoteVariations.mutate({
            agentId: agentId,
            actionId: actionId,
            existingContent: content,
          })
          break
        case "dm":
          if (!actionId) {
            return {
              data: null,
              error: "Action ID is required for DM variations",
            }
          }
          result = await trpc.sigma.generateDMVariations.mutate({
            agentId: agentId,
            actionId: actionId,
            existingContent: content,
          })
          break
        default:
          return {
            data: null,
            error: `Unsupported action type: ${actionType}`,
          }
      }
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : "Failed to generate variations",
      }
    }

    // Handle different response formats based on action type
    if (result.success) {
      let variations: Variation[] | null = null

      if (actionType === "post" && result.post && result.post.variations) {
        variations = result.post.variations
      } else if (actionType === "reply" && result.reply && result.reply.variations) {
        variations = result.reply.variations
      } else if (actionType === "quote" && result.quote && result.quote.variations) {
        variations = result.quote.variations
      } else if (actionType === "dm" && result.dm && result.dm.variations) {
        variations = result.dm.variations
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
