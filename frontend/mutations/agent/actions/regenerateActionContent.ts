"use server"

import { AGENT_ACTION_REGENERATE_URL } from "@/constants/api"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { logger } from "@squib/logger";

/**
 * Regenerates action content with optional length override
 * @param actionId - The ID of the action to regenerate
 * @param lengthOverride - Optional length constraints {min: number, max: number} in words
 * @returns The updated action with new content
 */
export default async function regenerateActionContent(
  actionId: string,
  lengthOverride?: { min: number; max: number }
): Promise<{ error?: string; action?: any }> {
  try {
    const response = await fetchWithAuthServer(AGENT_ACTION_REGENERATE_URL(actionId), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        lengthOverride,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      return {
        error: errorText || "Failed to regenerate content",
      }
    }

    const data = await response.json()
    // The response is double-nested, so we extract the inner action object
    const updatedAction = data.action?.action || data.action;

    return {
      action: updatedAction,
    }
  } catch (error) {
    logger.error("Error regenerating action content", { 
      error: error instanceof Error ? error.message : String(error),
      actionId
    })
    return {
      error: error instanceof Error ? error.message : "Failed to regenerate content",
    }
  }
}

