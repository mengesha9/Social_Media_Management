import {
  actionClassificationsTable,
  actionsTable,
  agentClientEnum,
  and,
  db,
  eq,
  gte,
  inArray,
  isNotNull,
  lte,
  or,
  type AgentClient,
} from "@squib/db"
import logger from "@squib/logger"
import { clearCalendarSchema, generateCalendarEntrySchema } from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { SQL } from "drizzle-orm"
import z from "zod"
import validateAgentAccess from "../../utils/validateAgentAccess"
import { callSigmaCreatePost, isPlaceholderAction } from "../auto-scheduler"
import { validateActionAndGetAgentId } from "./calendar-entries"

export async function clearCalendar(input: z.infer<typeof clearCalendarSchema>, ctx: TRPCContext) {
  const { agentId, platform, startDate, endDate } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to clear calendar entries",
    })
  }

  // Validate that the user has access to this agent (admin role required for clearing calendar)
  const canAccess = await validateAgentAccess(agentId, ctx.userId, "admin")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to clear calendar entries for this agent",
    })
  }

  try {
    // Build conditions to find scheduled actions to clear from actions table
    // IMPORTANT: Clear both "scheduled" AND "pending" actions that have postAt timestamps
    // - Auto-scheduling creates actions with status="pending" + postAt (awaiting approval)
    // - Manual scheduling from UI sets status="scheduled" + postAt (approved and scheduled)
    // - Both types should be cleared when user clicks "Clear Calendar"
    // - Only clear actions with postAt (scheduled for calendar) to avoid deleting unscheduled pending actions
    const conditions: SQL<unknown>[] = [
      eq(actionsTable.agentId, agentId),
      // Clear both "scheduled" (approved) and "pending" (auto-scheduled awaiting approval) actions
      // Both have postAt timestamps and appear in the calendar
      or(eq(actionsTable.status, "scheduled"), eq(actionsTable.status, "pending")) as any,
      // Must have a postAt timestamp (scheduled for calendar)
      // This ensures we only clear calendar-scheduled actions, not unscheduled pending actions
      isNotNull(actionsTable.postAt),
      // Only clear future scheduled actions (not past)
      gte(actionsTable.postAt, new Date()),
    ]

    if (platform) {
      const platformValue = platform.toLowerCase() as AgentClient
      if (agentClientEnum.enumValues.includes(platformValue)) {
        conditions.push(eq(actionsTable.client, platformValue))
      }
    }

    if (startDate) {
      const start = new Date(startDate)
      if (!isNaN(start.getTime())) {
        conditions.push(gte(actionsTable.postAt, start))
      }
    }

    if (endDate) {
      const end = new Date(endDate)
      if (!isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999)
        conditions.push(lte(actionsTable.postAt, end))
      }
    }

    const filteredConditions = conditions.filter(Boolean) as SQL<unknown>[]
    const whereClause = and(...filteredConditions)

    // First, get all action IDs that will be deleted to clean up related data
    const actionsToDelete = await db
      .select({ id: actionsTable.id })
      .from(actionsTable)
      .where(whereClause)

    let deletedCount = 0

    if (actionsToDelete.length > 0) {
      const actionIds = actionsToDelete.map((a) => a.id)

      // Delete related action classifications first (to avoid foreign key constraints)
      // Note: actionClassificationsTable has onDelete: cascade, but we delete explicitly for safety
      if (actionIds.length > 0) {
        await db
          .delete(actionClassificationsTable)
          .where(inArray(actionClassificationsTable.actionId, actionIds))
      }

      // Then delete the actions from the actions table
      // This permanently removes scheduled actions from the database
      const deletedActions = await db
        .delete(actionsTable)
        .where(whereClause)
        .returning({ id: actionsTable.id })

      deletedCount = deletedActions.length
    }

    logger.info("Calendar cleared - deleted scheduled actions from actions table", {
      agentId,
      platform,
      deletedCount,
      actionIds: actionsToDelete.map((r) => r.id).slice(0, 10), // Log first 10 IDs for debugging
    })

    return {
      message: "Calendar cleared successfully",
      clearedCount: deletedCount,
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Error clearing calendar", {
      agentId,
      error: error instanceof Error ? error.message : error,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to clear calendar",
    })
  }
}

export async function generateCalendarEntry(
  input: z.infer<typeof generateCalendarEntrySchema>,
  ctx: TRPCContext,
) {
  const { id } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to generate calendar entries",
    })
  }

  try {
    // Validate access and get action (member role sufficient for generating content)
    const { action } = await validateActionAndGetAgentId(id, ctx.userId, "member")

    // Check if it's a placeholder
    const actionData = action.data as any
    if (!isPlaceholderAction(actionData)) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Action is not a placeholder. Content already exists.",
      })
    }

    const platform = action.client as AgentClient
    const subreddit = platform === "reddit" ? "auto" : undefined

    logger.info("Generating content for placeholder action", {
      actionId: id,
      agentId: action.agentId,
      platform,
    })

    // Call sigma-engine to generate content
    const result = await callSigmaCreatePost(action.agentId, platform, id, subreddit)

    if (!result.success) {
      logger.error("Failed to trigger post generation", {
        actionId: id,
        error: result.error,
      })
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: result.error || "Failed to trigger post generation",
      })
    }

    logger.info("Post generation triggered successfully", { actionId: id })

    // Return immediately - sigma-engine will update the action asynchronously
    return {
      data: action,
      message: "Post generation started",
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Error generating content for placeholder", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to generate content",
    })
  }
}
