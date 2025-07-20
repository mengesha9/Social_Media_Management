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
    logger.info(`[callManager] Generating ${n} onboarding posts for agent ${agentId || 'unknown'}`)
    logger.debug(`[callManager] Manager URL: ${MANAGER_URL}`)
    logger.debug(`[callManager] Request payload:`, { 
      characterFileTopics: characterFile.topics?.slice(0, 3),
      characterFileAdjectives: characterFile.adjectives?.slice(0, 3),
      n,
      typicalPostLength,
      agentId 
    })
    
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

    logger.info(`[callManager] Manager API responded with status: ${response.status}`)

    if (!response.ok) {
      const errorText = await response.text()
      logger.error(`[callManager] Manager API error response:`, errorText)
      throw new Error(`Manager responded with status ${response.status}: ${errorText}`)
    }

    const data = await response.json()
    logger.debug(`[callManager] Manager API response data:`, {
      success: data.success,
      postsCount: data.posts?.length,
      error: data.error
    })
    
    if (!data.success) {
      throw new Error(data.error || "Manager post generation failed")
    }

    logger.info(`[callManager] Successfully received ${data.posts?.length || 0} posts from Manager`)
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