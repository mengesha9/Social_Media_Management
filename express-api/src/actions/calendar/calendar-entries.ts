import {
  actionClassificationsTable,
  actionsTable,
  agentClientEnum,
  and,
  db,
  eq,
  gte,
  inArray,
  InferSelectModel,
  isNotNull,
  isNull,
  lte,
  or,
  type AgentClient,
} from "@squib/db"
import logger from "@squib/logger"
import {
  deleteCalendarEntrySchema,
  getCalendarEntriesSchema,
  updateCalendarEntrySchema,
} from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { asc, count, desc, SQL } from "drizzle-orm"
import z from "zod"
import validateAgentAccess from "../../utils/validateAgentAccess"

/**
 * Helper function to validate action access and get agent ID
 * Shared across calendar operations that work with individual actions
 */
export async function validateActionAndGetAgentId(
  actionId: string,
  userId: string,
  requiredRole: "owner" | "admin" | "member" | "viewer" = "member",
) {
  const action = await db.query.actionsTable.findFirst({
    where: eq(actionsTable.id, actionId),
    with: {
      agent: true,
    },
  })

  if (!action) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Action not found",
    })
  }

  if (!action.agent) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Agent not found for this action",
    })
  }

  // Validate that the user has access to this agent with the required role
  const canAccess = await validateAgentAccess(action.agent.id, userId, requiredRole)
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to access this action",
    })
  }

  return { action, agentId: action.agent.id }
}

export async function getCalendarEntries(
  input: z.infer<typeof getCalendarEntriesSchema>,
  ctx: TRPCContext,
) {
  const {
    agentId,
    startDate,
    endDate,
    platform,
    type,
    status,
    limit: limitInput,
    offset: offsetInput,
    includeCount,
  } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to fetch calendar entries",
    })
  }

  // Validate that the user has access to this agent (viewer role sufficient for read-only access)
  const canAccess = await validateAgentAccess(agentId, ctx.userId, "viewer")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to view calendar entries for this agent",
    })
  }

  try {
    const conditions: SQL<unknown>[] = [eq(actionsTable.agentId, agentId)]
    const limitNumber = limitInput ?? 500
    const offsetNumber = offsetInput ?? 0
    const limit = Number.isFinite(limitNumber) ? Math.min(Math.max(limitNumber, 1), 1000) : 500
    const offset = Number.isFinite(offsetNumber) ? Math.max(offsetNumber, 0) : 0
    const shouldIncludeCount = includeCount ?? false

    if (startDate) {
      const start = new Date(startDate)
      if (!isNaN(start.getTime())) {
        conditions.push(
          or(
            and(isNotNull(actionsTable.postAt), gte(actionsTable.postAt, start)),
            and(isNull(actionsTable.postAt), gte(actionsTable.createdAt, start)),
          ) as SQL<unknown>,
        )
      }
    }

    if (endDate) {
      const end = new Date(endDate)
      if (!isNaN(end.getTime())) {
        // Include actions up to end of day
        end.setHours(23, 59, 59, 999)
        conditions.push(
          or(
            and(isNotNull(actionsTable.postAt), lte(actionsTable.postAt, end)),
            and(isNull(actionsTable.postAt), lte(actionsTable.createdAt, end)),
          ) as SQL<unknown>,
        )
      }
    }

    if (platform) {
      const platformValue = platform.toLowerCase() as AgentClient
      if (agentClientEnum.enumValues.includes(platformValue)) {
        conditions.push(eq(actionsTable.client, platformValue))
      }
    }

    if (type) {
      const types = type
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
      if (types.length > 0) {
        conditions.push(inArray(actionsTable.type, types as any))
      }
    }

    if (status) {
      const statuses = status
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
      if (statuses.length > 0) {
        conditions.push(inArray(actionsTable.status, statuses as any))
      }
    }

    // IMPORTANT: Filter "Actions to Schedule" to exclude auto-scheduled actions
    // - Agent-generated pending: status="pending", postAt=null (should appear in "Actions to Schedule")
    // - Auto-scheduled pending: status="pending", postAt=set (should NOT appear in "Actions to Schedule")
    // - When fetching "pending" status WITHOUT date range, exclude actions with postAt set
    //   This is the "Actions to Schedule" use case - only show unscheduled pending actions
    if (status && !startDate && !endDate) {
      const statuses = status
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
      // If fetching "pending" status without date range (Actions to Schedule), exclude auto-scheduled
      if (statuses.includes("pending") && statuses.length === 1) {
        conditions.push(isNull(actionsTable.postAt))
      }
    }

    // For calendar view: if fetching "scheduled" or "pending" with date range,
    // only show actions that have a postAt timestamp (assigned to time slots)
    // This ensures auto-scheduled "pending" actions with postAt appear in calendar
    if (startDate && endDate && status) {
      const statuses = status
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
      // If fetching scheduled/pending actions for calendar with date range, require postAt
      if (statuses.some((s) => s === "scheduled" || s === "pending")) {
        conditions.push(isNotNull(actionsTable.postAt))
      }
    }

    const filteredConditions = conditions.filter(Boolean) as SQL<unknown>[]
    const whereClause = and(...filteredConditions)

    const actionRows = await db
      .select({
        action: actionsTable,
        classification: actionClassificationsTable,
      })
      .from(actionsTable)
      .leftJoin(
        actionClassificationsTable,
        eq(actionClassificationsTable.actionId, actionsTable.id),
      )
      .where(whereClause)
      .orderBy(asc(actionsTable.postAt), desc(actionsTable.createdAt))
      .limit(limit)
      .offset(offset)

    let totalCount: number | undefined
    if (shouldIncludeCount) {
      const countResult = await db.select({ value: count() }).from(actionsTable).where(whereClause)
      totalCount = Number(countResult[0]?.value ?? 0)
    }

    const entries = actionRows.map((row) => ({
      ...row.action,
      classification: row.classification ?? undefined,
    }))

    return {
      data: entries,
      count: entries.length,
      totalCount,
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Error fetching calendar entries", {
      agentId,
      error: error instanceof Error ? error.message : error,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to fetch calendar entries",
    })
  }
}

export async function updateCalendarEntry(
  input: z.infer<typeof updateCalendarEntrySchema>,
  ctx: TRPCContext,
) {
  const { id, postAt, status, data } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to update calendar entries",
    })
  }

  try {
    // Validate access (admin role required for updating calendar entries)
    await validateActionAndGetAgentId(id, ctx.userId, "admin")

    const updateData: Partial<InferSelectModel<typeof actionsTable>> = {
      updatedAt: new Date(),
    }

    if (postAt !== undefined) {
      if (postAt === null) {
        updateData.postAt = null
      } else {
        const scheduledDate = new Date(postAt)
        if (!isNaN(scheduledDate.getTime())) {
          updateData.postAt = scheduledDate
        }
      }
    }

    if (status) {
      const validStatuses = ["rejected", "pending", "scheduled", "approved", "failed", "flagged"]
      if (validStatuses.includes(status)) {
        updateData.status = status as any
      }
    }

    if (data !== undefined) {
      updateData.data = data
    }

    const [updated] = await db
      .update(actionsTable)
      .set(updateData)
      .where(eq(actionsTable.id, id))
      .returning()

    if (!updated) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Action not found",
      })
    }

    logger.info("Calendar entry updated", {
      actionId: id,
      updates: Object.keys(updateData),
    })

    return {
      data: updated,
      message: "Entry updated successfully",
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Error updating calendar entry", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to update calendar entry",
    })
  }
}

export async function deleteCalendarEntry(
  input: z.infer<typeof deleteCalendarEntrySchema>,
  ctx: TRPCContext,
) {
  const { id } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to delete calendar entries",
    })
  }

  try {
    // Validate access (admin role required for deleting calendar entries)
    await validateActionAndGetAgentId(id, ctx.userId, "admin")

    const [deleted] = await db.delete(actionsTable).where(eq(actionsTable.id, id)).returning()

    if (!deleted) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Action not found",
      })
    }

    logger.info("Calendar entry deleted", { actionId: id })

    return {
      data: deleted,
      message: "Entry deleted successfully",
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Error deleting calendar entry", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to delete calendar entry",
    })
  }
}
