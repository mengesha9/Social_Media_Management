import { db, eq, agentsTable } from "@squib/db"
import logger from "@squib/logger"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"

export interface StartAgentInput {
  id: string
}

export interface StopAgentInput {
  id: string
}

export interface RestartAgentInput {
  id: string
}

export interface ValidateCredentialsInput {
  client: "twitter"
  username: string
  password: string
  email: string
  cookieData?: unknown
}

/**
 * Validates that an agent belongs to the specified user
 * @throws {TRPCError} NOT_FOUND if agent not found or user doesn't own it
 */
async function validateAgentOwnership(agentId: string, userId: string) {
  const agent = await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, agentId),
  })

  if (!agent) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Agent not found",
    })
  }

  if (agent.userId !== userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to access this agent",
    })
  }

  return agent
}

export async function startAgent(input: StartAgentInput, ctx: TRPCContext) {
  const { id } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to start an agent",
    })
  }

  // Validate that the user owns this agent
  await validateAgentOwnership(id, ctx.userId)

  // Check payment eligibility before starting agent
  const { checkAgentStartEligibility } = await import("../flowglad.js")
  const eligibilityResult = await checkAgentStartEligibility(ctx.userId, id)

  if (!eligibilityResult.ok) {
    logger.error("Failed to check agent eligibility", {
      agentId: id,
      userId: ctx.userId,
      error: eligibilityResult.error,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to verify subscription status. Please try again.",
    })
  }

  if (!eligibilityResult.data.eligible) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: eligibilityResult.data.error || "You are not eligible to start this agent",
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
    const response = await fetch(`${sigmaUrl}/agents/start/${id}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      // Handle specific error cases from sigma engine
      if (errorData.error === "ACCOUNT_BLOCKED") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "ACCOUNT_BLOCKED",
        })
      }

      logger.error("Sigma start agent failed", {
        agentId: id,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorData.message || "Failed to start agent",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to start agent", { agentId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to start agent",
    })
  }
}

export async function stopAgent(input: StopAgentInput, ctx: TRPCContext) {
  const { id } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to stop an agent",
    })
  }

  // Validate that the user owns this agent
  await validateAgentOwnership(id, ctx.userId)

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
    const response = await fetch(`${sigmaUrl}/agents/stop/${id}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      // If agent is not found in sigma engine, consider it a success (idempotent)
      if (errorData.message === "Agent not found") {
        logger.info("Agent not found in sigma engine, considering stop successful", { agentId: id })
        return { success: true }
      }

      logger.error("Sigma stop agent failed", {
        agentId: id,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorData.message || "Failed to stop agent",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to stop agent", { agentId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to stop agent",
    })
  }
}

export async function restartAgent(input: RestartAgentInput, ctx: TRPCContext) {
  const { id } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to restart an agent",
    })
  }

  // Validate that the user owns this agent
  await validateAgentOwnership(id, ctx.userId)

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
    const response = await fetch(`${sigmaUrl}/agents/restart/${id}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      logger.error("Sigma restart agent failed", {
        agentId: id,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorData.message || "Failed to restart agent",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to restart agent", { agentId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to restart agent",
    })
  }
}

export async function validateCredentials(input: ValidateCredentialsInput, ctx: TRPCContext) {
  const { client, username, password, email, cookieData } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to validate credentials",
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
      client: string
      username: string
      password: string
      email: string
      userId: string
      cookieData?: unknown
    } = {
      client,
      username,
      password,
      email,
      userId: ctx.userId,
    }

    if (cookieData) {
      requestBody.cookieData = cookieData
    }

    const response = await fetch(`${sigmaUrl}/validate-credentials`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      // Handle specific validation error codes from sigma engine
      const errorCode = errorData.code
      if (errorCode) {
        // Return specific error codes for the frontend to handle
        if (
          [
            "ACCOUNT_BLOCKED",
            "ACCOUNT_NOT_FOUND",
            "WRONG_PASSWORD",
            "PASSKEY_VERIFICATION_ON",
            "INVALID_COOKIES",
            "COOKIE_VALIDATION_FAILED",
          ].includes(errorCode)
        ) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: errorCode,
          })
        }
      }

      logger.error("Sigma validate credentials failed", {
        client,
        username,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to validate credentials",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to validate credentials", { client, username, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to validate credentials",
    })
  }
}
