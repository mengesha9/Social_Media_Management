import {
  actionsTable,
  agentsTable,
  and,
  db,
  eq,
  inArray,
  onboardingTable,
  or,
  referralsTable,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import { updateReferralStatus } from "./referral-service"

/**
 * Track email verification milestone
 * Call this when a user verifies their email
 */
export async function trackEmailVerification(userId: string): Promise<void> {
  try {
    logger.info(`Tracking email verification for user ${userId}`)

    // First try to find referral by userId
    let referral = await db.query.referralsTable.findFirst({
      where: eq(referralsTable.referredUserId, userId),
    })

    // If not found by userId, try to find by email (in case referral was created before userId was set)
    if (!referral) {
      logger.debug(`Referral not found by userId, trying email lookup`, { userId })

      // Get user's email to search by
      const user = await db.query.usersTable.findFirst({
        where: eq(usersTable.id, userId),
      })

      if (user?.email) {
        logger.debug(`Looking up referral by email: ${user.email}`)

        referral = await db.query.referralsTable.findFirst({
          where: eq(referralsTable.referredEmail, user.email),
        })

        // If found by email but doesn't have userId, update it
        if (referral) {
          logger.info(`Found referral by email, checking if userId needs to be set`, {
            referralId: referral.id,
            hasUserId: !!referral.referredUserId,
            currentStatus: referral.status,
          })

          if (!referral.referredUserId) {
            const referralId = referral.id
            await db
              .update(referralsTable)
              .set({
                referredUserId: userId,
                updatedAt: new Date(),
              })
              .where(eq(referralsTable.id, referralId))

            // Refetch the referral to get updated data
            referral = await db.query.referralsTable.findFirst({
              where: eq(referralsTable.id, referralId),
            })

            if (referral) {
              logger.info(`Updated referral with userId after email verification lookup`, {
                referralId: referral.id,
                userId,
                email: user.email,
                status: referral.status,
              })
            } else {
              logger.warn(`Failed to refetch referral after updating userId`, {
                referralId,
                userId,
                email: user.email,
              })
              return // Can't continue without referral
            }
          }
        } else {
          logger.debug(`No referral found by email either`, { email: user.email })
        }
      } else {
        logger.warn(`User not found or has no email`, { userId })
      }
    }

    if (!referral) {
      logger.debug(`No referral found for user ${userId} during email verification`)
      return // No referral for this user
    }

    logger.info(`Found referral for verification tracking`, {
      referralId: referral.id,
      currentStatus: referral.status,
      hasVerifiedAt: !!referral.verifiedAt,
      referredUserId: referral.referredUserId,
    })

    // Always update status to "verified" if user is verified and status is "signup"
    // Also ensure verifiedAt timestamp is set
    if (referral.status === "signup") {
      logger.info(`Updating referral status from signup to verified`, {
        referralId: referral.id,
        userId,
      })
      await updateReferralStatus(userId, "verified")
      logger.info(`Email verification tracked for referral`, {
        userId,
        referralId: referral.id,
        previousStatus: "signup",
        newStatus: "verified",
      })
    } else if (referral.status === "verified") {
      // Even if already verified, ensure rewards exist (in case they weren't created initially)
      logger.debug(`Referral already at verified status, ensuring rewards exist`, {
        userId,
        referralId: referral.id,
        currentStatus: referral.status,
      })
      // Call updateReferralStatus to ensure rewards exist even if status doesn't change
      await updateReferralStatus(userId, "verified")
    } else if (referral.status === "activated") {
      // If already activated (e.g., user created agent before verifying email),
      // ensure verifiedAt timestamp is set even though status won't change
      if (!referral.verifiedAt) {
        await db
          .update(referralsTable)
          .set({
            verifiedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(referralsTable.id, referral.id))
        logger.info(`Set verifiedAt timestamp for already-activated referral`, {
          userId,
          referralId: referral.id,
        })
      } else {
        logger.debug(
          `Referral already activated and verifiedAt already set, skipping email verification update`,
          {
            userId,
            referralId: referral.id,
            currentStatus: referral.status,
          },
        )
      }
    } else {
      logger.warn(`Unexpected referral status: ${referral.status}`, {
        userId,
        referralId: referral.id,
        status: referral.status,
      })
    }
  } catch (error) {
    logger.error("Error tracking email verification", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      userId,
    })
  }
}

/**
 * Check if user has completed activation requirements
 * Activation = (completed onboarding + first approved post) OR (agent creation)
 *
 * Path 1: Agent creation alone is sufficient
 * Path 2: Onboarding completed AND first post approved
 */
async function checkActivationRequirements(userId: string): Promise<boolean> {
  try {
    // Path 1: Check if user has created an agent (agent creation alone is sufficient)
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.userId, userId),
    })

    const hasAgent = !!agent

    if (hasAgent) {
      logger.info(`User ${userId} meets activation requirements (agent created)`, {
        hasAgent: true,
        agentId: agent.id,
        path: "agent_creation",
      })
      return true
    }

    // Path 2: Check if onboarding is completed AND first post is approved
    // Get onboarding status
    const onboarding = await db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.userId, userId),
    })

    const onboardingCompleted = onboarding?.generationStatus === "completed"

    if (!onboardingCompleted) {
      logger.debug(`User ${userId} does not meet activation requirements`, {
        hasAgent: false,
        onboardingCompleted: false,
        reason: "no_agent_and_onboarding_not_completed",
      })
      return false
    }

    // Check if user has approved at least one post
    // Posts require agents, so we need to check if there's an approved post
    // Since posts belong to agents, we need to check through agents
    const userAgents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
    })

    if (userAgents.length === 0) {
      return false
    }

    const agentIds = userAgents.map((agent) => agent.id)

    // Check if any agent has an approved or scheduled action
    const approvedActions = await db.query.actionsTable.findFirst({
      where: and(
        inArray(actionsTable.agentId, agentIds),
        or(eq(actionsTable.status, "approved"), eq(actionsTable.status, "scheduled")),
      ),
    })

    const hasApprovedPost = !!approvedActions

    if (hasApprovedPost) {
      logger.info(
        `User ${userId} meets activation requirements (onboarding completed + post approved)`,
        {
          hasAgent: false,
          onboardingCompleted: true,
          hasApprovedPost: true,
          path: "onboarding_and_post",
        },
      )
      return true
    }

    logger.debug(`User ${userId} does not meet activation requirements`, {
      hasAgent: false,
      onboardingCompleted: true,
      hasApprovedPost: false,
      reason: "onboarding_completed_but_no_approved_post",
    })

    return false
  } catch (error) {
    logger.error("Error checking activation requirements", { error, userId })
    return false
  }
}

/**
 * Track agent creation milestone
 * Call this when a user creates their first agent
 */
export async function trackAgentCreation(userId: string): Promise<void> {
  try {
    // First try to find referral by userId
    let referral = await db.query.referralsTable.findFirst({
      where: eq(referralsTable.referredUserId, userId),
    })

    // If not found by userId, try to find by email (in case referral was created before userId was set)
    if (!referral) {
      // Get user's email to search by
      const user = await db.query.usersTable.findFirst({
        where: eq(usersTable.id, userId),
      })

      if (user?.email) {
        referral = await db.query.referralsTable.findFirst({
          where: eq(referralsTable.referredEmail, user.email),
        })

        // If found by email but doesn't have userId, update it
        if (referral && !referral.referredUserId) {
          const referralId = referral.id
          await db
            .update(referralsTable)
            .set({
              referredUserId: userId,
              updatedAt: new Date(),
            })
            .where(eq(referralsTable.id, referralId))

          // Refetch the referral to get updated data
          referral = await db.query.referralsTable.findFirst({
            where: eq(referralsTable.id, referralId),
          })

          if (referral) {
            logger.info(`Updated referral with userId after agent creation lookup`, {
              referralId: referral.id,
              userId,
              email: user.email,
            })
          } else {
            logger.warn(`Failed to refetch referral after updating userId`, {
              referralId,
              userId,
              email: user.email,
            })
          }
        }
      }
    }

    if (!referral) {
      logger.debug(`No referral found for user ${userId} during agent creation`)
      return // No referral for this user
    }

    // If already activated, no need to check again
    if (referral.status === "activated") {
      logger.debug(`Referral already activated, skipping agent creation update`, {
        userId,
        referralId: referral.id,
      })
      return
    }

    // Check if activation requirements are met (regardless of current status)
    // If user creates agent before email verification, we should still check activation
    const isActivated = await checkActivationRequirements(userId)

    if (isActivated) {
      await updateReferralStatus(userId, "activated")
      logger.info(`Agent creation tracked - user activated`, {
        userId,
        referralId: referral.id,
        previousStatus: referral.status,
      })
    } else {
      logger.info(`Agent created but activation requirements not yet met (no agent found)`, {
        userId,
        currentStatus: referral.status,
      })
    }
  } catch (error) {
    logger.error("Error tracking agent creation", { error, userId })
  }
}

/**
 * Track first post approval milestone
 * Call this when a user's first post is approved
 */
export async function trackFirstPostApproval(userId: string): Promise<void> {
  try {
    const referral = await db.query.referralsTable.findFirst({
      where: eq(referralsTable.referredUserId, userId),
    })

    if (!referral) {
      return // No referral for this user
    }

    // If already activated, no need to check again
    if (referral.status === "activated") {
      return
    }

    // Check if activation requirements are met (regardless of current status)
    const isActivated = await checkActivationRequirements(userId)

    if (isActivated) {
      await updateReferralStatus(userId, "activated")
      logger.info(`First post approved - user activated`, { userId, referralId: referral.id })
    } else {
      logger.info(`First post approved but activation requirements not yet met`, { userId })
    }
  } catch (error) {
    logger.error("Error tracking first post approval", { error, userId })
  }
}

/**
 * Track onboarding completion milestone
 * Call this when a user completes onboarding (generationStatus = "completed")
 */
export async function trackOnboardingCompletion(userId: string): Promise<void> {
  try {
    const referral = await db.query.referralsTable.findFirst({
      where: eq(referralsTable.referredUserId, userId),
    })

    if (!referral) {
      return // No referral for this user
    }

    // If already activated, no need to check again
    if (referral.status === "activated") {
      return
    }

    // Check if activation requirements are now met (onboarding just completed)
    const isActivated = await checkActivationRequirements(userId)

    if (isActivated) {
      await updateReferralStatus(userId, "activated")
      logger.info(`Onboarding completion tracked - user activated`, {
        userId,
        referralId: referral.id,
      })
    } else {
      logger.info(
        `Onboarding completed but activation requirements not yet met (agent not created)`,
        { userId },
      )
    }
  } catch (error) {
    logger.error("Error tracking onboarding completion", { error, userId })
  }
}

/**
 * Manually trigger activation check
 * Useful for batch processing or admin actions
 */
export async function triggerActivationCheck(userId: string): Promise<{
  success: boolean
  activated: boolean
  message: string
}> {
  try {
    const referral = await db.query.referralsTable.findFirst({
      where: eq(referralsTable.referredUserId, userId),
    })

    if (!referral) {
      return {
        success: false,
        activated: false,
        message: "No referral found for this user",
      }
    }

    const meetsRequirements = await checkActivationRequirements(userId)

    if (meetsRequirements) {
      // Always call updateReferralStatus - it will ensure rewards exist even if already activated
      await updateReferralStatus(userId, "activated")
      return {
        success: true,
        activated: true,
        message: "User activated successfully",
      }
    }

    // If already activated but requirements are met, ensure rewards exist
    if (referral.status === "activated") {
      // Ensure rewards exist even if already activated
      await updateReferralStatus(userId, "activated")
      return {
        success: true,
        activated: true,
        message: "User already activated, rewards ensured",
      }
    }

    return {
      success: true,
      activated: false,
      message: "User does not yet meet activation requirements",
    }
  } catch (error) {
    logger.error("Error in activation check", { error, userId })
    return {
      success: false,
      activated: false,
      message: "Error checking activation requirements",
    }
  }
}
