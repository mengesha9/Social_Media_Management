import { actionsTable, db, eq, type AgentClient } from "@squib/db"
import logger from "@squib/logger"
import { createPlaceholderForSlot, generatePostForSlot } from "./post-generation"
import { normalizeActionType } from "./slot-utils"
import type { PendingActionWithClassification, Slot } from "./types"

export async function assignActionsToSlots(
  agentId: string,
  platform: AgentClient,
  slots: Slot[],
  actions: PendingActionWithClassification[],
  shouldGenerateSync: boolean = false,
) {
  const scheduled: { actionId: string; scheduledAt: Date }[] = []
  const placeholders: { actionId: string; scheduledAt: Date }[] = []
  const generated: { actionId: string; scheduledAt: Date }[] = []

  const actionPools = new Map<Slot["type"], PendingActionWithClassification[]>()
  // Initialize pools for all slot types
  const slotTypes = new Set(slots.map((s) => s.type))
  slotTypes.forEach((slotType) => {
    if (!actionPools.has(slotType)) {
      actionPools.set(slotType, [])
    }
  })

  // All actions passed here are posts (filtered in getPendingActions)
  // Only assign existing posts to "original" slots
  // Engagement actions are created fresh as placeholders
  for (const action of actions) {
    const classificationType = action.classification?.postType ?? normalizeActionType(action.type)
    const pool = actionPools.get(classificationType as Slot["type"])
    if (pool) {
      pool.push(action)
    } else {
      // Fallback to original pool if classification doesn't match
      const originalPool = actionPools.get("original")
      if (originalPool) {
        originalPool.push(action)
      }
    }
  }

  // Sort pools by confidence
  Array.from(actionPools.entries()).forEach(([type, pool]) => {
    pool.sort((a, b) => {
      const aScore = a.classification?.confidence ?? 0
      const bScore = b.classification?.confidence ?? 0
      return bScore - aScore
    })
  })

  for (const slot of slots) {
    // For engagement actions (reply, comment, repost, engagement), always create placeholders
    // They don't have pre-existing content and don't need generation - just time slot allocation
    const isEngagementSlot = slot.type !== "original"

    if (isEngagementSlot) {
      // Create placeholder immediately for engagement actions
      const placeholder = await createPlaceholderForSlot(agentId, platform, slot)
      placeholders.push({ actionId: placeholder.id, scheduledAt: slot.scheduledAt })
    } else {
      // For original (post) slots: try to assign existing post or generate
      const pool = actionPools.get(slot.type)
      const candidate = pool && pool.length > 0 ? pool.shift() : undefined

      if (candidate) {
        // Assign existing post to slot
        // Keep status as "pending" so posts go to approval queue
        await db
          .update(actionsTable)
          .set({
            status: "pending", // Keep pending for approval
            postAt: slot.scheduledAt, // Assign timestamp from auto-schedule
            updatedAt: new Date(),
          })
          .where(eq(actionsTable.id, candidate.id))

        scheduled.push({ actionId: candidate.id, scheduledAt: slot.scheduledAt })
      } else {
        // No existing post available - either generate or create placeholder
        if (shouldGenerateSync && slot.type === "original") {
          // Generate post synchronously for small calendars
          try {
            const generatedAction = await generatePostForSlot(agentId, platform, slot.scheduledAt)
            if (generatedAction) {
              generated.push({ actionId: generatedAction.id, scheduledAt: slot.scheduledAt })
            } else {
              // Fallback to placeholder if generation fails
              const placeholder = await createPlaceholderForSlot(agentId, platform, slot)
              placeholders.push({ actionId: placeholder.id, scheduledAt: slot.scheduledAt })
            }
          } catch (error) {
            logger.error("Failed to generate post for slot, creating placeholder", {
              agentId,
              platform,
              slotTime: slot.scheduledAt.toISOString(),
              error: error instanceof Error ? error.message : String(error),
            })
            // Fallback to placeholder on error
            const placeholder = await createPlaceholderForSlot(agentId, platform, slot)
            placeholders.push({ actionId: placeholder.id, scheduledAt: slot.scheduledAt })
          }
        } else {
          // Create placeholder for large calendars or failed generation
          const placeholder = await createPlaceholderForSlot(agentId, platform, slot)
          placeholders.push({ actionId: placeholder.id, scheduledAt: slot.scheduledAt })
        }
      }
    }
  }

  return { scheduled, placeholders, generated }
}
