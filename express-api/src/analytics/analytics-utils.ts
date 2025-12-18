import { type CadenceSnapshot } from "@squib/db"
import logger from "@squib/logger"
import { getCadenceSchema, recomputeCadenceSchema } from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import z from "zod"
import validateAgentAccess from "../utils/validateAgentAccess"
import {
  getLatestCadenceSnapshot,
  recomputeCadenceSnapshot,
  type AgentClient,
} from "./cadence-service"

export async function getCadence(
  input: z.infer<typeof getCadenceSchema>,
  ctx: TRPCContext,
): Promise<{ snapshot: CadenceSnapshot | null }> {
  const { agentId, platform } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to fetch cadence data",
    })
  }

  // Validate agent access - viewer role is sufficient for reading cadence
  const canAccess = await validateAgentAccess(agentId, ctx.userId, "viewer")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to access cadence data for this agent",
    })
  }

  try {
    const snapshot = await getLatestCadenceSnapshot(agentId, platform as AgentClient)

    return { snapshot: snapshot ?? null }
  } catch (error) {
    logger.error("Failed to fetch cadence snapshot", { agentId, platform, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Unable to fetch cadence snapshot",
    })
  }
}

export async function recomputeCadence(
  input: z.infer<typeof recomputeCadenceSchema>,
  ctx: TRPCContext,
): Promise<{
  snapshot: CadenceSnapshot
  sampleSize: number
  confidenceScore: number
}> {
  const { agentId, platform, lookbackDays } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to recompute cadence data",
    })
  }

  // Validate agent access - member role required for recomputing cadence
  const canAccess = await validateAgentAccess(agentId, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to recompute cadence data for this agent",
    })
  }

  try {
    const result = await recomputeCadenceSnapshot(agentId, platform as AgentClient, {
      lookbackDays,
    })

    return {
      snapshot: result.snapshot,
      sampleSize: result.sampleSize,
      confidenceScore: result.confidenceScore,
    }
  } catch (error) {
    logger.error("Failed to recompute cadence snapshot", { agentId, platform, error })

    // Check if it's an "Agent not found" error
    if (error instanceof Error && error.message.includes("Agent")) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: error.message,
      })
    }

    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Unable to recompute cadence snapshot",
    })
  }
}
