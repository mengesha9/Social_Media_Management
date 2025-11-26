import {
  actionsTable,
  db,
  eq,
  InferSelectModel,
  and,
  isNotNull,
  gte,
  agentsTable,
  userMetadataTable,
  actionStatusEnum,
} from "@squib/db"
import logger from "@squib/logger"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"

export interface LengthOverride {
  min: number
  max: number
}

export interface ApproveActionInput {
  id: string
  time?: string | "instant" | "auto" // ISO date string, "instant", "auto", or undefined (defaults to instant)
  lengthOverride?: LengthOverride
}

export interface UpdateActionStatusInput {
  id: string
  status: (typeof actionStatusEnum.enumValues)[number]
  postAt?: string
}

export interface GetScheduledActionsInput {
  agentId: string
}

export interface GetActionInfoInput {
  id: string
}

export interface GetAgentTimezoneInput {
  agentId: string
}

/**
 * Validates that an action belongs to an agent owned by the specified user
 * @throws {TRPCError} UNAUTHORIZED if action not found or user doesn't own the agent
 */
async function validateActionOwnership(actionId: string, userId: string) {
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

  if (action.agent.userId !== userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to access this action",
    })
  }

  return action
}

export async function approveAction(input: ApproveActionInput, ctx: TRPCContext) {
  const { id, time = "instant", lengthOverride } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to approve an action",
    })
  }

  // Validate that the user owns the agent associated with this action
  await validateActionOwnership(id, ctx.userId)

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  // Call sigma-engine to approve the action
  try {
    const requestBody: {
      time: string
      lengthOverride?: LengthOverride
    } = {
      time: time,
    }

    if (lengthOverride) {
      requestBody.lengthOverride = lengthOverride
    }

    const response = await fetch(`${sigmaUrl}/actions/approve/${id}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      logger.error("Sigma approval failed", {
        actionId: id,
        status: response.status,
        statusText: response.statusText,
        errorText,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorText || "Failed to approve action",
      })
    }

    const data = await response.json().catch(() => ({}))

    return {
      success: true,
      postAt: data.postAt || null,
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

export async function updateActionStatus(input: UpdateActionStatusInput, ctx: TRPCContext) {
  const { id, status, postAt } = input

  // Validate that the user owns the agent associated with this action
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to update an action status",
    })
  }

  await validateActionOwnership(id, ctx.userId)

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

  return { message: "Action status updated successfully" }
}

export async function getScheduledActions(input: GetScheduledActionsInput, ctx: TRPCContext) {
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

export async function getActionInfo(input: GetActionInfoInput, ctx: TRPCContext) {
  const { id } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to get action info",
    })
  }

  // Validate that the user owns the agent associated with this action
  const action = await validateActionOwnership(id, ctx.userId)

  return action
}

export async function getAgentTimezone(input: GetAgentTimezoneInput, ctx: TRPCContext) {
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
