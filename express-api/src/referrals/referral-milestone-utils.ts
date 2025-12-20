import logger from "@squib/logger"
import {
  trackAgentCreatedMilestoneSchema,
  trackOnboardingCompletedMilestoneSchema,
  trackVerifiedMilestoneSchema,
} from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import z from "zod"
import {
  trackAgentCreation,
  trackEmailVerification,
  trackOnboardingCompletion,
} from "./referral-tracking"

/**
 * Track email verification milestone
 */
export async function trackVerifiedMilestone(
  input: z.infer<typeof trackVerifiedMilestoneSchema>,
  ctx: TRPCContext,
) {
  const { userId } = input

  try {
    await trackEmailVerification(userId)
    return { success: true }
  } catch (error) {
    logger.error("Error in trackVerifiedMilestone", {
      error: error instanceof Error ? error.message : String(error),
      userId,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to track verification milestone",
    })
  }
}

/**
 * Track agent creation milestone
 */
export async function trackAgentCreatedMilestone(
  input: z.infer<typeof trackAgentCreatedMilestoneSchema>,
  ctx: TRPCContext,
) {
  const { userId } = input

  try {
    await trackAgentCreation(userId)
    return { success: true }
  } catch (error) {
    logger.error("Error in trackAgentCreatedMilestone", {
      error: error instanceof Error ? error.message : String(error),
      userId,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to track agent creation milestone",
    })
  }
}

/**
 * Track onboarding completion milestone
 */
export async function trackOnboardingCompletedMilestone(
  input: z.infer<typeof trackOnboardingCompletedMilestoneSchema>,
  ctx: TRPCContext,
) {
  const { userId } = input

  try {
    await trackOnboardingCompletion(userId)
    return { success: true }
  } catch (error) {
    logger.error("Error in trackOnboardingCompletedMilestone", {
      error: error instanceof Error ? error.message : String(error),
      userId,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to track onboarding completion milestone",
    })
  }
}
