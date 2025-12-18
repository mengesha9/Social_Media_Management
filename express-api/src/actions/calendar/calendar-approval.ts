import { actionsTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import {
  approveCalendarEntrySchema,
  rejectCalendarEntrySchema,
  scheduleCalendarEntrySchema,
} from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import z from "zod"
import { validateActionAndGetAgentId } from "./calendar-entries"

export async function approveCalendarEntry(
  input: z.infer<typeof approveCalendarEntrySchema>,
  ctx: TRPCContext,
) {
  const { id } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to approve calendar entries",
    })
  }

  try {
    // Validate access and get action (admin role required for approving calendar entries)
    const { action } = await validateActionAndGetAgentId(id, ctx.userId, "admin")

    if (action.status !== "pending") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Action is not pending (current status: ${action.status})`,
      })
    }

    const [updated] = await db
      .update(actionsTable)
      .set({
        status: "approved",
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, id))
      .returning()

    logger.info("Calendar entry approved", { actionId: id })

    return {
      data: updated,
      message: "Entry approved successfully",
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Error approving calendar entry", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to approve calendar entry",
    })
  }
}

export async function rejectCalendarEntry(
  input: z.infer<typeof rejectCalendarEntrySchema>,
  ctx: TRPCContext,
) {
  const { id, reason } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to reject calendar entries",
    })
  }

  try {
    // Validate access and get action (admin role required for rejecting calendar entries)
    const { action } = await validateActionAndGetAgentId(id, ctx.userId, "admin")

    if (action.status !== "pending") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Action is not pending (current status: ${action.status})`,
      })
    }

    const [updated] = await db
      .update(actionsTable)
      .set({
        status: "rejected",
        rejectionReason: reason || null,
        postAt: null,
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, id))
      .returning()

    logger.info("Calendar entry rejected", { actionId: id, reason })

    return {
      data: updated,
      message: "Entry rejected successfully",
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Error rejecting calendar entry", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to reject calendar entry",
    })
  }
}

export async function scheduleCalendarEntry(
  input: z.infer<typeof scheduleCalendarEntrySchema>,
  ctx: TRPCContext,
) {
  const { id, postAt } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to schedule calendar entries",
    })
  }

  try {
    // Validate access and get action (admin role required for scheduling calendar entries)
    const { action } = await validateActionAndGetAgentId(id, ctx.userId, "admin")

    const scheduledDate = new Date(postAt)
    if (isNaN(scheduledDate.getTime())) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Invalid postAt date",
      })
    }

    if (action.status !== "approved" && action.status !== "pending") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Action must be approved or pending (current status: ${action.status})`,
      })
    }

    const [updated] = await db
      .update(actionsTable)
      .set({
        status: "scheduled",
        postAt: scheduledDate,
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, id))
      .returning()

    logger.info("Calendar entry scheduled", { actionId: id, postAt: scheduledDate })

    return {
      data: updated,
      message: "Entry scheduled successfully",
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Error scheduling calendar entry", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to schedule calendar entry",
    })
  }
}
