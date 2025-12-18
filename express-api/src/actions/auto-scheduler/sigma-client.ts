import type { AgentClient } from "@squib/db"
import logger from "@squib/logger"

/**
 * Helper function to call sigma-engine /create-post endpoint
 */
export async function callSigmaCreatePost(
  agentId: string,
  platform: AgentClient,
  actionId?: string,
  subreddit?: string,
): Promise<{ success: boolean; error?: string }> {
  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("[callSigmaCreatePost] Missing SIGMA_URL or SIGMA_SECRET env vars")
    return { success: false, error: "Sigma engine configuration missing" }
  }

  try {
    // For auto-generation, pass empty context (or undefined)
    // Sigma-engine now allows empty context when actionId is provided (for auto-scheduling)
    // Platform clients will treat empty/undefined context as auto-generation trigger
    const requestBody: any = {
      agentId,
      context: "", // Empty string triggers auto-generation in platform clients
      imageIds: [],
      generateVariations: false,
      analyzeImages: false,
      generateAIImages: false,
    }

    // Add actionId if provided (for updating existing placeholder action)
    if (actionId) {
      requestBody.actionId = actionId
    }

    // Add subreddit for Reddit platform
    if (platform === "reddit" && subreddit) {
      requestBody.subreddit = subreddit
    }

    const response = await fetch(`${sigmaUrl}/create-post`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text()
      logger.error(`[callSigmaCreatePost] Failed to generate post: ${response.status} ${errorText}`)
      return {
        success: false,
        error: `Sigma engine returned status ${response.status}: ${errorText}`,
      }
    }

    return { success: true }
  } catch (error) {
    logger.error(`[callSigmaCreatePost] Error generating post:`, error)
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

/**
 * Check if an action is a placeholder (has placeholder flag in data)
 */
export function isPlaceholderAction(data: any): boolean {
  if (!data || typeof data !== "object") return false
  return Boolean((data as any).placeholder)
}
