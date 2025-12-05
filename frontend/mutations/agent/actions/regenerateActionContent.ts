"use server"

import { createServerTRPCClient } from "@/lib/trpc/server"
import { logger } from "@squib/logger"

/**
 * Regenerates action content with optional length override
 * @param actionId - The ID of the action to regenerate
 * @param lengthOverride - Optional length constraints {min: number, max: number} in words
 * @returns The updated action with new content
 */
export default async function regenerateActionContent(
  actionId: string,
  lengthOverride?: { min: number; max: number },
): Promise<{ error?: string; action?: any }> {
  try {
    const trpc = await createServerTRPCClient()

    const result = await trpc.actions.regenerate.mutate({
      id: actionId,
      lengthOverride,
    })

    return {
      action: result,
    }
  } catch (error) {
    logger.error("Error regenerating action content", {
      error: error instanceof Error ? error.message : String(error),
      actionId,
    })
    return {
      error: error instanceof Error ? error.message : "Failed to regenerate content",
    }
  }
}
