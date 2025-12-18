import { actionsTable, db, eq, type Action, type AgentClient } from "@squib/db"
import logger from "@squib/logger"
import { SLOT_TYPE_TO_ACTION } from "./constants"
import { callSigmaCreatePost, isPlaceholderAction } from "./sigma-client"
import type { Slot } from "./types"

/**
 * Build placeholder action data structure
 */
export function buildPlaceholderActionData(
  platform: AgentClient,
  slotType: Slot["type"],
  actionType: (typeof actionsTable.type.enumValues)[number],
): Action {
  // For engagement actions (reply, comment, repost, like), these are time slot allocations
  // No content generation needed - target will be discovered at execution time
  const isEngagementAction = slotType !== "original"

  const placeholderEnvelope = {
    client: platform,
    placeholder: true,
    slotType,
    actionType,
    note: isEngagementAction
      ? "Auto-scheduled engagement slot - target to be discovered at execution time"
      : "Auto-schedule placeholder",
  }

  return placeholderEnvelope as unknown as Action
}

/**
 * Generate a post for a specific slot (synchronous generation)
 */
export async function generatePostForSlot(
  agentId: string,
  platform: AgentClient,
  scheduledAt: Date,
): Promise<{ id: string } | null> {
  // Pre-create action with placeholder data, status=pending, and postAt
  // Post generation will fill in the content
  const placeholderType = SLOT_TYPE_TO_ACTION["original"] // Only posts for auto-scheduling
  const placeholderData = buildPlaceholderActionData(platform, "original", placeholderType)

  // For Reddit, we need to select a subreddit
  // Sigma-engine will handle subreddit selection automatically if not provided
  // For auto-scheduling, we'll let sigma-engine pick (passing "auto" or undefined)
  let subreddit: string | undefined = platform === "reddit" ? "auto" : undefined

  const [placeholderAction] = await db
    .insert(actionsTable)
    .values({
      agentId,
      client: platform,
      type: placeholderType,
      status: "pending", // Pending for approval
      postAt: scheduledAt, // Scheduled time
      data: placeholderData,
    })
    .returning({ id: actionsTable.id })

  // Call sigma-engine to generate post content and update the action
  logger.info("Generating post for auto-scheduled slot", {
    actionId: placeholderAction.id,
    agentId,
    platform,
    scheduledAt: scheduledAt.toISOString(),
  })

  const result = await callSigmaCreatePost(agentId, platform, placeholderAction.id, subreddit)

  if (!result.success) {
    // If generation fails, delete the placeholder and return null
    logger.error("Post generation failed, deleting placeholder", {
      actionId: placeholderAction.id,
      agentId,
      error: result.error,
    })
    await db.delete(actionsTable).where(eq(actionsTable.id, placeholderAction.id))
    return null
  }

  // Poll for post generation to complete and update the action
  // Post generation can take 5-30 seconds, but we use shorter timeout for faster testing
  // Reduced timeout: 30 seconds max (was 60) to fail faster if generation is stuck
  const maxWaitTime = 30000 // 30 seconds (reduced from 60 for faster testing)
  const pollInterval = 1500 // Check every 1.5 seconds (was 2) for faster detection
  const startTime = Date.now()

  while (Date.now() - startTime < maxWaitTime) {
    await new Promise((resolve) => setTimeout(resolve, pollInterval))

    // Check if action was updated with content
    const updatedAction = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, placeholderAction.id),
    })

    if (updatedAction) {
      // Check if content was generated (has content field and not placeholder)
      const hasContent =
        updatedAction.data &&
        typeof updatedAction.data === "object" &&
        !isPlaceholderAction(updatedAction.data) &&
        (updatedAction.data as any).content !== undefined

      if (hasContent) {
        logger.info("Post generation completed successfully", {
          actionId: placeholderAction.id,
          agentId,
          waitTime: Date.now() - startTime,
        })
        return { id: placeholderAction.id }
      }
    }
  }

  // If still placeholder after waiting, generation may have failed or is still in progress
  logger.warn("Post generation timeout - content may still be generating", {
    actionId: placeholderAction.id,
    agentId,
    waitTime: Date.now() - startTime,
  })
  // Return the action anyway - content might update asynchronously
  return { id: placeholderAction.id }
}

/**
 * Create a placeholder action for a slot (for large calendars or when generation fails)
 */
export async function createPlaceholderForSlot(
  agentId: string,
  platform: AgentClient,
  slot: Slot,
): Promise<{ id: string }> {
  const placeholderType = SLOT_TYPE_TO_ACTION[slot.type]
  const placeholderData = buildPlaceholderActionData(platform, slot.type, placeholderType)

  const [placeholderAction] = await db
    .insert(actionsTable)
    .values({
      agentId,
      client: platform,
      type: placeholderType,
      status: "pending", // Keep pending for approval
      postAt: slot.scheduledAt, // Assign timestamp from auto-schedule
      data: placeholderData,
    })
    .returning({ id: actionsTable.id })

  return placeholderAction
}
