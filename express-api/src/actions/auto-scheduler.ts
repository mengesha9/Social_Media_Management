import { agentsTable, db, eq, type AgentClient } from "@squib/db"
import logger from "@squib/logger"
import { assignActionsToSlots } from "./auto-scheduler/action-assignment"
import {
  clearScheduledActions,
  getCadenceSnapshot,
  getPendingActions,
} from "./auto-scheduler/data-helpers"
import { generateSlots } from "./auto-scheduler/slot-generation"
import type { AutoScheduleRequest, SchedulingMode } from "./auto-scheduler/types"
import { DEFAULT_DURATION_WEEKS } from "./auto-scheduler/types"

export async function autoScheduleAgent(request: AutoScheduleRequest) {
  const mode: SchedulingMode = request.mode ?? "authentic"
  const rawDuration = Number(request.durationWeeks ?? DEFAULT_DURATION_WEEKS)
  const safeDuration = Number.isFinite(rawDuration) ? rawDuration : DEFAULT_DURATION_WEEKS
  const durationWeeks = Math.max(1, Math.min(8, safeDuration))

  // Log the duration to debug timeframe selection
  logger.info("Auto schedule request received", {
    requestedDuration: request.durationWeeks,
    rawDuration,
    safeDuration,
    finalDurationWeeks: durationWeeks,
    mode,
  })

  const agent = await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, request.agentId),
  })

  if (!agent) {
    throw new Error("Agent not found")
  }

  // Check if agent is engagement_only - they cannot create posts
  const isEngagementOnly = agent.type === "engagement_only"
  if (isEngagementOnly) {
    logger.info("Agent is engagement_only, auto-scheduling is disabled", {
      agentId: agent.id,
      agentType: agent.type,
    })
    throw new Error("Auto-scheduling is not available for engagement-only agents")
  }

  const platform: AgentClient = request.platform ?? (agent.client as AgentClient)

  // Clear all existing scheduled/pending actions with postAt before auto-scheduling
  // This ensures clean slate for testing timeframe selection
  const clearedCount = await clearScheduledActions(agent.id, platform)
  logger.info("Cleared existing scheduled actions before auto-schedule", {
    agentId: agent.id,
    platform,
    clearedCount,
  })

  const snapshot = await getCadenceSnapshot(agent.id, platform, true)
  const pendingActions = await getPendingActions(agent.id, platform)

  const slots = generateSlots(snapshot, durationWeeks, mode)

  // Always use placeholders for all durations - content generated on demand when user clicks
  // This provides instant scheduling with async content generation
  const slotCount = slots.length
  const shouldGenerateSync = false

  logger.info("Starting auto-schedule with post generation", {
    agentId: agent.id,
    platform,
    durationWeeks,
    slotCount: slots.length,
    existingPendingActions: pendingActions.length,
    shouldGenerateSync,
    generationStrategy: shouldGenerateSync ? "synchronous" : "placeholder",
  })

  const { scheduled, placeholders, generated } = await assignActionsToSlots(
    agent.id,
    platform,
    slots,
    pendingActions,
    shouldGenerateSync,
  )

  logger.info("Auto schedule completed", {
    agentId: agent.id,
    platform,
    scheduledCount: scheduled.length,
    placeholderCount: placeholders.length,
    generatedCount: generated.length,
    generationMode: shouldGenerateSync ? "synchronous" : "placeholder",
  })

  return {
    scheduledCount: scheduled.length,
    placeholderCount: placeholders.length,
    generatedCount: generated.length,
    scheduledActions: scheduled,
    placeholderActions: placeholders,
    generatedActions: generated,
  }
}

// Re-export commonly used functions and types
export { callSigmaCreatePost, isPlaceholderAction } from "./auto-scheduler/sigma-client"
export type {
  AutoScheduleRequest,
  PendingActionWithClassification,
  Slot,
} from "./auto-scheduler/types"
