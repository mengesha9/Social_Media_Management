import logger from "@squib/logger"
import {
  getAdminAgentStatusSchema,
  startAdminAgentSchema,
  stopAdminAgentSchema,
} from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import z from "zod"

export async function getAgentStatus(
  _input: z.infer<typeof getAdminAgentStatusSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId || !ctx.isAdmin) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Admin access required",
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
    const url = `${sigmaUrl}/status`
    logger.info("Getting agent status for admins from:", url)

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      logger.error("Sigma get agent status failed", {
        status: response.status,
        statusText: response.statusText,
        errorText,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorText || "Failed to get agent status",
      })
    }

    const data = await response.json()
    return data
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to get agent status", { error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to get agent status",
    })
  }
}

export async function startAgentAdmin(
  input: z.infer<typeof startAdminAgentSchema>,
  ctx: TRPCContext,
) {
  const { id } = input

  if (!ctx.userId || !ctx.isAdmin) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Admin access required",
    })
  }

  logger.info("Admin starting agent:", id)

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
    const url = `${sigmaUrl}/agents/start/${id}`
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      logger.error("Sigma start agent (admin) failed", {
        agentId: id,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorData.error || "Failed to start agent",
      })
    }

    const data = await response.json()

    if (!data.success) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: data.error || "Failed to start agent",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to start agent (admin)", { agentId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to start agent",
    })
  }
}

export async function stopAgentAdmin(
  input: z.infer<typeof stopAdminAgentSchema>,
  ctx: TRPCContext,
) {
  const { id } = input

  if (!ctx.userId || !ctx.isAdmin) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Admin access required",
    })
  }

  logger.info("Admin stopping agent:", id)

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
    const url = `${sigmaUrl}/agents/stop/${id}`
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      logger.error("Sigma stop agent (admin) failed", {
        agentId: id,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorData.error || "Failed to stop agent",
      })
    }

    const data = await response.json()

    if (!data.success) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: data.error || "Failed to stop agent",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to stop agent (admin)", { agentId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to stop agent",
    })
  }
}
