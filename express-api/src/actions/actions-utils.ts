import {
  actionsTable,
  agentsTable,
  and,
  db,
  eq,
  gte,
  InferSelectModel,
  isNotNull,
  userMetadataTable,
} from "@squib/db"
import logger from "@squib/logger"
import {
  approveActionSchema,
  autoScheduleSchema,
  cancelScheduledActionSchema,
  flagActionSchema,
  getActionInfoSchema,
  getAgentTimezoneSchema,
  getScheduledActionsSchema,
  lengthOverrideSchema,
  regenerateActionSchema,
  rejectActionSchema,
  resolveFlaggedActionSchema,
  rewriteTextSchema,
  updateActionStatusSchema,
} from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import z from "zod"
import { trackFirstPostApproval } from "../referrals/referral-tracking"
import validateAgentAccess from "../utils/validateAgentAccess"
import { autoScheduleAgent } from "./auto-scheduler"

/**
 * Validates that an action belongs to an agent owned by the specified user
 * @throws {TRPCError} UNAUTHORIZED if action not found or user doesn't own the agent
 */
async function validateActionAccess(
  actionId: string,
  userId: string,
  requiredRole: "owner" | "admin" | "member" | "viewer" = "owner",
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

  // Check agent access (this handles both user-owned agents and agency bucket agents)
  const canAccess = await validateAgentAccess(action.agentId, userId, requiredRole)
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to access this action",
    })
  }

  return action
}

/**
 * Validates OAuth status for an action before approval
 */
async function validateOAuthForAction(actionId: string): Promise<void> {
  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    throw new Error("Missing SIGMA_URL or SIGMA_SECRET")
  }

  const response = await fetch(`${sigmaUrl}/oauth/actions/validate-oauth/${actionId}`, {
    method: "POST",
    headers: {
      "X-Sigma-Secret": sigmaSecret,
      "Content-Type": "application/json",
    },
  })

  if (response.status === 401) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "OAuth re-authentication required",
    })
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "Unknown error")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `OAuth validation error (HTTP ${response.status}): ${body}`,
    })
  }
}

/**
 * Gets the agent ID from an action
 */
async function getAgentIdFromAction(actionId: string): Promise<string> {
  const action = await db.query.actionsTable.findFirst({
    where: eq(actionsTable.id, actionId),
    columns: {
      agentId: true,
    },
  })

  if (!action) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Action not found",
    })
  }

  return action.agentId
}

/**
 * Gets the user's timezone from the agent
 */
async function getUserTimezone(agentId: string): Promise<string> {
  const agent = await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, agentId),
    columns: {
      userId: true,
    },
  })

  if (!agent || !agent.userId) {
    return "America/New_York"
  }

  const userMetadata = await db.query.userMetadataTable.findFirst({
    where: eq(userMetadataTable.userId, agent.userId),
    columns: {
      timezone: true,
    },
  })

  return userMetadata?.timezone || "America/New_York"
}

/**
 * Checks if a time falls in sleep hours (10pm - 6am) in the user's timezone
 */
function isInSleepHours(time: Date, timezone: string): boolean {
  try {
    const localTime = new Date(time.toLocaleString("en-US", { timeZone: timezone }))
    const hour = localTime.getHours()
    // Block hours: 22 (10pm) through 5 (5:59am) - 6am is allowed
    return hour >= 22 || hour < 6
  } catch (error) {
    // If timezone conversion fails, use UTC
    const hour = time.getUTCHours()
    return hour >= 22 || hour < 6
  }
}

/**
 * Checks if a candidate time conflicts with scheduled actions (within 1 hour)
 */
function hasConflictWithScheduled(candidateTime: Date, scheduledTimes: Date[]): boolean {
  const oneHour = 60 * 60 * 1000 // milliseconds
  for (const scheduledTime of scheduledTimes) {
    const timeDiff = Math.abs(candidateTime.getTime() - scheduledTime.getTime())
    if (timeDiff < oneHour) {
      return true
    }
  }
  return false
}

/**
 * Finds the optimal time to post an action, avoiding sleep hours and conflicts
 */
async function findOptimalPostTime(agentId: string): Promise<Date> {
  const timezone = await getUserTimezone(agentId)
  const scheduledActions = await db.query.actionsTable.findMany({
    where: and(
      eq(actionsTable.agentId, agentId),
      eq(actionsTable.status, "scheduled"),
      isNotNull(actionsTable.postAt),
      gte(actionsTable.postAt, new Date()),
    ),
    columns: {
      postAt: true,
    },
  })

  const now = new Date()
  const oneHour = 60 * 60 * 1000
  const scheduledTimes = scheduledActions.map((a) => a.postAt!).filter((t) => t !== null)

  // Start checking from 1 hour from now (minimum)
  let candidateTime = new Date(now.getTime() + oneHour)
  const maxIterations = 200
  let iteration = 0

  while (iteration < maxIterations) {
    // Check if in sleep hours (10pm - 6am)
    if (isInSleepHours(candidateTime, timezone)) {
      // Advance to 6am the next day
      const localTime = new Date(candidateTime.toLocaleString("en-US", { timeZone: timezone }))
      const year = localTime.getFullYear()
      const month = localTime.getMonth()
      const day = localTime.getDate()
      const hour = localTime.getHours()

      let nextMorning = new Date(year, month, day, 6, 0, 0, 0)
      // Convert to target timezone
      const nextMorningStr = nextMorning.toLocaleString("en-US", { timeZone: timezone })
      nextMorning = new Date(nextMorningStr)

      // If we're already past 6am today, go to tomorrow
      if (hour >= 6) {
        nextMorning = new Date(nextMorning.getTime() + 24 * 60 * 60 * 1000)
      }

      candidateTime = nextMorning
      continue
    }

    // Check if at least 1 hour from now
    if (candidateTime.getTime() - now.getTime() < oneHour) {
      candidateTime = new Date(now.getTime() + oneHour)
      continue
    }

    // Check for conflicts with scheduled actions
    if (hasConflictWithScheduled(candidateTime, scheduledTimes)) {
      // Find the next scheduled action after this time and move past it
      let closestFutureTime = candidateTime
      for (const scheduledTime of scheduledTimes) {
        if (
          scheduledTime.getTime() > candidateTime.getTime() &&
          scheduledTime.getTime() < closestFutureTime.getTime() + 2 * oneHour
        ) {
          closestFutureTime = scheduledTime
        }
      }
      candidateTime = new Date(closestFutureTime.getTime() + oneHour)
      iteration++
      continue
    }

    // At this point, candidateTime is valid - now apply smart randomness
    const localCandidate = new Date(candidateTime.toLocaleString("en-US", { timeZone: timezone }))
    const candidateHour = localCandidate.getHours()

    let maxNegativeMinutes = 60 // Start with ±1 hour
    let maxPositiveMinutes = 60

    // If we're at 6am-7am, limit negative offset to avoid going into sleep hours
    if (candidateHour === 6) {
      maxNegativeMinutes = localCandidate.getMinutes() // Can only go back to 6:00am
    }

    // Check 1-hour spacing going backwards
    for (const scheduledTime of scheduledTimes) {
      if (scheduledTime.getTime() < candidateTime.getTime()) {
        const gapMinutes = Math.floor(
          (candidateTime.getTime() - scheduledTime.getTime()) / (60 * 1000),
        )
        if (gapMinutes < 60 + maxNegativeMinutes) {
          const safeNegative = gapMinutes - 60
          if (safeNegative < maxNegativeMinutes) {
            maxNegativeMinutes = safeNegative
          }
        }
      }
    }

    // Check sleep hours boundary going forwards
    if (candidateHour === 21) {
      const minutesUntilSleep = 60 - localCandidate.getMinutes() // Minutes until 22:00
      if (minutesUntilSleep < maxPositiveMinutes) {
        maxPositiveMinutes = Math.max(0, minutesUntilSleep - 1) // Leave 1 minute buffer
      }
    }

    // Check 1-hour spacing going forwards
    for (const scheduledTime of scheduledTimes) {
      if (scheduledTime.getTime() > candidateTime.getTime()) {
        const gapMinutes = Math.floor(
          (scheduledTime.getTime() - candidateTime.getTime()) / (60 * 1000),
        )
        if (gapMinutes < 60 + maxPositiveMinutes) {
          const safePositive = gapMinutes - 60
          if (safePositive < maxPositiveMinutes) {
            maxPositiveMinutes = safePositive
          }
        }
      }
    }

    // Ensure we have at least some randomness possible
    maxNegativeMinutes = Math.max(0, maxNegativeMinutes)
    maxPositiveMinutes = Math.max(0, maxPositiveMinutes)

    // Apply randomness within safe window
    if (maxNegativeMinutes > 0 || maxPositiveMinutes > 0) {
      const totalRange = maxNegativeMinutes + maxPositiveMinutes
      const randomOffset = Math.floor(Math.random() * (totalRange + 1))
      const randomMinutes = randomOffset - maxNegativeMinutes
      const finalTime = new Date(candidateTime.getTime() + randomMinutes * 60 * 1000)

      logger.info(
        `[AI-SCHEDULE] Scheduled for ${finalTime.toLocaleString("en-US", { timeZone: timezone, hour: "2-digit", minute: "2-digit", timeZoneName: "short" })}`,
      )
      return finalTime
    } else {
      logger.info(
        `[AI-SCHEDULE] Scheduled for ${candidateTime.toLocaleString("en-US", { timeZone: timezone, hour: "2-digit", minute: "2-digit", timeZoneName: "short" })}`,
      )
      return candidateTime
    }
  }

  // Safety fallback: schedule 2 hours from now if we couldn't find a slot
  const fallbackTime = new Date(now.getTime() + 2 * oneHour)
  logger.warn(
    `[AI-SCHEDULE] FALLBACK: Hit iteration limit, scheduled for ${fallbackTime.toLocaleString("en-US", { timeZone: timezone, hour: "2-digit", minute: "2-digit", timeZoneName: "short" })}`,
  )
  return fallbackTime
}

/**
 * Approves an action immediately via Sigma Engine
 */
async function approveActionInstant(
  actionId: string,
  flairId?: string,
  flairText?: string,
): Promise<void> {
  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    throw new Error("Missing SIGMA_URL or SIGMA_SECRET")
  }

  const requestBody: {
    flairId?: string
    flairText?: string
  } = {}

  if (flairId) {
    requestBody.flairId = flairId
  }
  if (flairText) {
    requestBody.flairText = flairText
  }

  const response = await fetch(`${sigmaUrl}/actions/approve/${actionId}`, {
    method: "POST",
    headers: {
      "X-Sigma-Secret": sigmaSecret,
      "Content-Type": "application/json",
    },
    body: Object.keys(requestBody).length > 0 ? JSON.stringify(requestBody) : undefined,
  })

  if (!response.ok) {
    let errorMessage = "Failed to approve action"

    try {
      const errorData = await response.json()
      errorMessage = errorData.error || errorMessage
    } catch {
      const errorText = await response.text().catch(() => "")
      if (errorText) {
        errorMessage = errorText
      }
    }

    // Map HTTP status to TRPC error code
    const code = response.status === 429 ? "TOO_MANY_REQUESTS" : "INTERNAL_SERVER_ERROR"

    throw new TRPCError({
      code,
      message: errorMessage,
    })
  }

  const responseData = await response.json().catch(() => null)

  if (responseData && responseData.rateLimited === true) {
    const resetAt = responseData.resetAt
      ? new Date(responseData.resetAt).toLocaleString()
      : "rate limit resets"

    throw new TRPCError({
      code: "BAD_REQUEST",
      message: responseData.message || `Action rate limited. Please try again after ${resetAt}.`,
      cause: {
        rateLimited: true,
        resetAt: responseData.resetAt,
      },
    })
  }

  if (responseData && responseData.success === false) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: responseData.message || "Failed to approve action",
    })
  }
}

/**
 * Regenerates action content with optional length override
 */
async function regenerateActionContent(
  actionId: string,
  lengthOverride?: z.infer<typeof lengthOverrideSchema>,
): Promise<void> {
  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    throw new Error("Missing SIGMA_URL or SIGMA_SECRET")
  }

  const requestBody: {
    lengthOverride?: z.infer<typeof lengthOverrideSchema>
  } = {}

  if (lengthOverride) {
    requestBody.lengthOverride = lengthOverride
  }

  const response = await fetch(`${sigmaUrl}/actions/regenerate/${actionId}`, {
    method: "POST",
    headers: {
      "X-Sigma-Secret": sigmaSecret,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => "Unknown error")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: errorText || "Failed to regenerate action content",
    })
  }
}

export async function approveAction(input: z.infer<typeof approveActionSchema>, ctx: TRPCContext) {
  const { id, time = "instant", lengthOverride, flairId, flairText } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to approve an action",
    })
  }

  // Validate that the user owns the agent associated with this action
  await validateActionAccess(id, ctx.userId, "member")

  try {
    // Validate OAuth status first for all approval types
    await validateOAuthForAction(id)

    // If length override is provided, regenerate content before approving
    if (lengthOverride) {
      logger.info(
        `Regenerating action ${id} with length override: min=${lengthOverride.min}, max=${lengthOverride.max}`,
      )
      await regenerateActionContent(id, lengthOverride)
    }

    // Get agent info for referral tracking
    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, id),
      with: {
        agent: {
          columns: {
            userId: true,
          },
        },
      },
    })

    // Handle different time types
    if (time === "instant") {
      // Instant approval with optional flair parameters
      await approveActionInstant(id, flairId, flairText)

      // Track first post approval for referral milestone
      if (action?.agent?.userId) {
        trackFirstPostApproval(action.agent.userId).catch((err) =>
          logger.error("Error tracking first post approval for referral", { error: err }),
        )
      }

      return {
        success: true,
        postAt: null,
      }
    } else if (time === "auto") {
      // Find optimal time using auto-scheduling algorithm
      const agentId = await getAgentIdFromAction(id)
      const optimalTime = await findOptimalPostTime(agentId)

      // Update database to scheduled status with the calculated time
      await db
        .update(actionsTable)
        .set({
          status: "scheduled",
          postAt: optimalTime,
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, id))

      // Track first post approval for referral milestone (scheduled posts also count)
      if (action?.agent?.userId) {
        trackFirstPostApproval(action.agent.userId).catch((err) =>
          logger.error("Error tracking first post approval for referral", { error: err }),
        )
      }

      return {
        success: true,
        postAt: optimalTime.toISOString(),
      }
    } else {
      // Manual schedule - parse the provided time
      const scheduledTime = new Date(time)

      if (isNaN(scheduledTime.getTime())) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid time format",
        })
      }

      // Update database to scheduled status
      await db
        .update(actionsTable)
        .set({
          status: "scheduled",
          postAt: scheduledTime,
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, id))

      // Track first post approval for referral milestone (scheduled posts also count)
      if (action?.agent?.userId) {
        trackFirstPostApproval(action.agent.userId).catch((err) =>
          logger.error("Error tracking first post approval for referral", { error: err }),
        )
      }

      return {
        success: true,
        postAt: scheduledTime.toISOString(),
      }
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to approve action", { actionId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to approve action",
    })
  }
}

export async function updateActionStatus(
  input: z.infer<typeof updateActionStatusSchema>,
  ctx: TRPCContext,
) {
  const { id, status, postAt } = input

  // Validate that the user owns the agent associated with this action
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to update an action status",
    })
  }

  await validateActionAccess(id, ctx.userId, "member")

  // Get action with agent info for referral tracking
  const action = await db.query.actionsTable.findFirst({
    where: eq(actionsTable.id, id),
    with: {
      agent: {
        columns: {
          userId: true,
        },
      },
    },
  })

  const updateData: Partial<InferSelectModel<typeof actionsTable>> = {
    status: status,
    updatedAt: new Date(),
  }

  if (postAt) {
    updateData.postAt = new Date(postAt)
  } else if (status === "pending") {
    // Clear postAt when canceling
    updateData.postAt = null
  }

  await db.update(actionsTable).set(updateData).where(eq(actionsTable.id, id))

  // Track first post approval for referral milestone when status changes to approved or scheduled
  if ((status === "approved" || status === "scheduled") && action?.agent?.userId) {
    trackFirstPostApproval(action.agent.userId).catch((err) =>
      logger.error("Error tracking first post approval for referral", { error: err }),
    )
  }

  return { message: "Action status updated successfully" }
}

export async function getScheduledActions(
  input: z.infer<typeof getScheduledActionsSchema>,
  ctx: TRPCContext,
) {
  const { agentId } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to get scheduled actions",
    })
  }

  const scheduledActions = await db.query.actionsTable.findMany({
    where: and(
      eq(actionsTable.agentId, agentId),
      eq(actionsTable.status, "scheduled"),
      isNotNull(actionsTable.postAt),
      gte(actionsTable.postAt, new Date()), // Only future actions
    ),
    orderBy: (actions, { asc }) => [asc(actions.postAt)],
  })

  return scheduledActions
}

export async function getActionInfo(input: z.infer<typeof getActionInfoSchema>, ctx: TRPCContext) {
  const { id } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to get action info",
    })
  }

  // Validate that the user owns the agent associated with this action
  const action = await validateActionAccess(id, ctx.userId, "viewer")

  return action
}

export async function getAgentTimezone(
  input: z.infer<typeof getAgentTimezoneSchema>,
  ctx: TRPCContext,
) {
  const { agentId } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to get agent timezone",
    })
  }

  const agent = await db.query.agentsTable.findFirst({
    where: and(eq(agentsTable.id, agentId), eq(agentsTable.userId, ctx.userId)),
  })

  if (!agent || !agent.userId) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Agent not found",
    })
  }

  const userMetadata = await db.query.userMetadataTable.findFirst({
    where: eq(userMetadataTable.userId, agent.userId),
  })

  if (!userMetadata) {
    return { timezone: "America/New_York" }
  }

  return { timezone: userMetadata.timezone }
}

export async function flagAction(input: z.infer<typeof flagActionSchema>, ctx: TRPCContext) {
  const { id, reason } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to flag an action",
    })
  }

  // Validate that the user owns the agent associated with this action
  await validateActionAccess(id, ctx.userId, "viewer")

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const requestBody: {
      userId: string
      reason?: string
    } = {
      userId: ctx.userId,
    }

    if (reason && reason.trim() !== "") {
      requestBody.reason = reason
    }

    const response = await fetch(`${sigmaUrl}/actions/flag/${id}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      logger.error("Sigma flag action failed", {
        actionId: id,
        status: response.status,
        statusText: response.statusText,
        errorText,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorText || "Failed to flag action",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to flag action", { actionId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to flag action",
    })
  }
}

export async function resolveFlaggedAction(
  input: z.infer<typeof resolveFlaggedActionSchema>,
  ctx: TRPCContext,
) {
  const { id, resolution, resolutionReason } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to resolve a flagged action",
    })
  }

  // Validate that the user owns the agent associated with this action
  await validateActionAccess(id, ctx.userId, "member")

  // Validate resolution type
  const normalizedResolution = resolution.trim().toLowerCase()
  if (normalizedResolution !== "pending") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid resolution type",
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const requestBody: {
      resolvedBy: string
      resolution: string
      resolutionReason?: string
    } = {
      resolvedBy: ctx.userId,
      resolution: normalizedResolution,
    }

    if (resolutionReason && resolutionReason.trim() !== "") {
      requestBody.resolutionReason = resolutionReason
    }

    const response = await fetch(`${sigmaUrl}/actions/flag/${id}/resolve`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      logger.error("Sigma resolve flagged action failed", {
        actionId: id,
        status: response.status,
        statusText: response.statusText,
        errorText,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorText || "Failed to resolve flagged action",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to resolve flagged action", { actionId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to resolve flagged action",
    })
  }
}

export async function regenerateAction(
  input: z.infer<typeof regenerateActionSchema>,
  ctx: TRPCContext,
) {
  const { id, lengthOverride } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to regenerate an action",
    })
  }

  // Validate that the user owns the agent associated with this action
  await validateActionAccess(id, ctx.userId, "member")

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const requestBody: {
      lengthOverride?: z.infer<typeof lengthOverrideSchema>
    } = {}

    if (lengthOverride) {
      requestBody.lengthOverride = lengthOverride
    }

    const response = await fetch(`${sigmaUrl}/actions/regenerate/${id}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      logger.error("Sigma regenerate action failed", {
        actionId: id,
        status: response.status,
        statusText: response.statusText,
        errorText,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorText || "Failed to regenerate action",
      })
    }

    const data = await response.json().catch(() => ({}))

    return {
      success: true,
      action: data.action || null,
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to regenerate action", { actionId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to regenerate action",
    })
  }
}

export async function rewriteText(input: z.infer<typeof rewriteTextSchema>, ctx: TRPCContext) {
  const { selectedText, fullText, context, customPrompt } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to rewrite text",
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const requestBody = {
      selectedText,
      fullText,
      context,
      customPrompt,
    }

    const response = await fetch(`${sigmaUrl}/rewrite-text`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      logger.error("Sigma rewrite text failed", {
        status: response.status,
        statusText: response.statusText,
        errorText,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorText || "Failed to rewrite text",
      })
    }

    const data = await response.json()

    return data
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to rewrite text", { error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to rewrite text",
    })
  }
}

export async function cancelScheduledAction(
  input: z.infer<typeof cancelScheduledActionSchema>,
  ctx: TRPCContext,
) {
  const { id } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to cancel a scheduled action",
    })
  }

  // Validate that the user owns the agent associated with this action
  const action = await validateActionAccess(id, ctx.userId, "member")

  // Validate that the action can be cancelled
  if (action.status !== "scheduled") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Action is not scheduled (current status: ${action.status})`,
    })
  }

  // Check if the scheduled time has already passed
  if (action.postAt && action.postAt < new Date()) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Action was scheduled in the past and may have already executed",
    })
  }

  // Update database to pending status (revert to schedulable state)
  await db
    .update(actionsTable)
    .set({
      status: "pending",
      postAt: null,
      updatedAt: new Date(),
    })
    .where(eq(actionsTable.id, id))

  return {
    success: true,
    message: "Action cancelled successfully",
  }
}

export async function rejectAction(input: z.infer<typeof rejectActionSchema>, ctx: TRPCContext) {
  const { id, rejectionReason } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to reject an action",
    })
  }

  // Validate that the user owns the agent associated with this action
  await validateActionAccess(id, ctx.userId, "member")

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const requestBody: {
      rejectionReason?: string
    } = {}

    if (rejectionReason) {
      requestBody.rejectionReason = rejectionReason
    }

    const response = await fetch(`${sigmaUrl}/actions/reject/${id}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      logger.error("Sigma reject action failed", {
        actionId: id,
        status: response.status,
        statusText: response.statusText,
        errorText,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorText || "Failed to reject action",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to reject action", { actionId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to reject action",
    })
  }
}

export async function autoSchedule(input: z.infer<typeof autoScheduleSchema>, ctx: TRPCContext) {
  const { agentId, durationWeeks, mode, platform } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to auto schedule actions",
    })
  }

  // Validate that the user has access to this agent (admin role required for auto-scheduling)
  // Auto-scheduling is a powerful operation that clears and regenerates the entire calendar,
  // so it requires admin privileges, consistent with other calendar modification operations
  const canAccess = await validateAgentAccess(agentId, ctx.userId, "admin")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to auto schedule actions for this agent",
    })
  }

  try {
    const result = await autoScheduleAgent({
      agentId,
      durationWeeks,
      mode: mode as "authentic" | "engagement_max" | undefined,
      platform: platform as "twitter" | "linkedin" | "reddit" | undefined,
    })

    return result
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    // Handle specific error cases
    if (error instanceof Error) {
      // Agent not found error (shouldn't happen if validateAgentAccess passed, but handle gracefully)
      if (error.message.includes("Agent not found") || error.message.includes("agent not found")) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Agent not found",
        })
      }

      // Engagement-only agents cannot use auto-scheduling
      if (error.message.includes("engagement-only")) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Auto-scheduling is not available for engagement-only agents",
        })
      }
    }

    logger.error("Failed to auto schedule actions", { agentId, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to auto schedule actions",
    })
  }
}
