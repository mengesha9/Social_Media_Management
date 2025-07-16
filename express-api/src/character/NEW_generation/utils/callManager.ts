import { CharacterFile } from "../character-file/initial/createInitialCharacterFile"
import logger from "@squib/logger"

const MANAGER_URL = process.env.NEXT_PUBLIC_GO_API_URL || "http://manager:8080"
const SIGMA_SECRET = process.env.SIGMA_SECRET

type GeneratedPost = {
  post: string
  thought: string
  imagePrompt?: string
  selectedAdjective: string
  selectedTopic: string
}

type GeneratedReply = {
  originalPost: string
  reply: string
  thought: string
  selectedAdjective: string
  selectedTopic: string
}

export async function callManagerGenerateOnboardingPosts(
  characterFile: CharacterFile,
  n: number,
  typicalPostLength?: [number, number],
  agentId?: string,
): Promise<GeneratedPost[]> {
  try {
    const response = await fetch(`${MANAGER_URL}/sigma/onboarding/generate-posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${SIGMA_SECRET}`,
      },
      body: JSON.stringify({
        characterFile,
        n,
        typicalPostLength,
        agentId,
      }),
    })

    if (!response.ok) {
      throw new Error(`Manager responded with status ${response.status}`)
    }

    const data = await response.json()
    
    if (!data.success) {
      throw new Error(data.error || "Manager post generation failed")
    }

    return data.posts
  } catch (error) {
    logger.error("Error calling Manager for onboarding post generation:", error)
    throw error
  }
}

export async function callManagerGenerateOnboardingReplies(
  characterFile: CharacterFile,
  n: number,
  typicalReplyLength?: [number, number],
  agentId?: string,
): Promise<GeneratedReply[]> {
  try {
    const response = await fetch(`${MANAGER_URL}/sigma/onboarding/generate-replies`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${SIGMA_SECRET}`,
      },
      body: JSON.stringify({
        characterFile,
        n,
        typicalReplyLength,
        agentId,
      }),
    })

    if (!response.ok) {
      throw new Error(`Manager responded with status ${response.status}`)
    }

    const data = await response.json()
    
    if (!data.success) {
      throw new Error(data.error || "Manager reply generation failed")
    }

    return data.replies
  } catch (error) {
    logger.error("Error calling Manager for onboarding reply generation:", error)
    throw error
  }
} 