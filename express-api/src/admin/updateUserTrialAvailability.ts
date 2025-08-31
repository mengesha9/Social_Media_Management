import { db, eq, usersTable } from "@squib/db"
import logger from "@squib/logger"

/**
 * Admin utility to update a user's trial availability
 * This is used when manually granting promotional access to users
 * @param userId - The user's ID
 * @param trialAvailability - Whether the user should have trial availability
 * @returns Success status and updated user data
 */
export async function updateUserTrialAvailability(
  userId: string,
  trialAvailability: boolean
) {
  try {
    logger.info(`[Admin] Updating trial availability for user ${userId} to ${trialAvailability}`)
    
    // Get current user state
    const currentUser = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })
    
    if (!currentUser) {
      logger.error(`[Admin] User ${userId} not found`)
      return { success: false, error: "User not found" }
    }
    
    // Update trial availability
    const [updatedUser] = await db
      .update(usersTable)
      .set({ trialAvailability })
      .where(eq(usersTable.id, userId))
      .returning({
        id: usersTable.id,
        email: usersTable.email,
        plan: usersTable.plan,
        trialAvailability: usersTable.trialAvailability,
        hasUsedTrial: usersTable.hasUsedTrial,
      })
    
    if (!updatedUser) {
      logger.error(`[Admin] Failed to update user ${userId}`)
      return { success: false, error: "Failed to update user" }
    }
    
    logger.info(`[Admin] Successfully updated user ${userId}:`, {
      email: updatedUser.email,
      plan: updatedUser.plan,
      trialAvailability: updatedUser.trialAvailability,
      hasUsedTrial: updatedUser.hasUsedTrial,
    })
    
    return { success: true, data: updatedUser }
  } catch (error) {
    logger.error(`[Admin] Error updating trial availability for user ${userId}:`, error)
    return { success: false, error: String(error) }
  }
}

/**
 * Admin utility to grant promotional access to a user
 * Sets them to a plan without using their trial
 * @param userId - The user's ID  
 * @param plan - The plan to grant ("standard" | "pro")
 * @param durationDays - How many days of access to grant (optional)
 */
export async function grantPromotionalAccess(
  userId: string,
  plan: "standard" | "pro",
  durationDays?: number
) {
  try {
    logger.info(`[Admin] Granting ${plan} promotional access to user ${userId} for ${durationDays || 'unlimited'} days`)
    
    const updateData: any = {
      plan,
      trialAvailability: false, // Disable trial since we're giving them promotional access
      billingInterval: "monthly",
    }
    
    // Set appropriate limits based on plan
    if (plan === "standard") {
      updateData.agentLimit = 3
      updateData.concurrentAgentLimit = 1
    } else if (plan === "pro") {
      updateData.agentLimit = 10
      updateData.concurrentAgentLimit = 1
    }
    
    // If duration is specified, set an end date
    if (durationDays) {
      const endDate = new Date()
      endDate.setDate(endDate.getDate() + durationDays)
      updateData.trialEndsAt = endDate // Reuse trial end date for promotional period
    }
    
    const [updatedUser] = await db
      .update(usersTable)
      .set(updateData)
      .where(eq(usersTable.id, userId))
      .returning({
        id: usersTable.id,
        email: usersTable.email,
        plan: usersTable.plan,
        trialAvailability: usersTable.trialAvailability,
        agentLimit: usersTable.agentLimit,
        concurrentAgentLimit: usersTable.concurrentAgentLimit,
        trialEndsAt: usersTable.trialEndsAt,
      })
    
    if (!updatedUser) {
      logger.error(`[Admin] Failed to grant promotional access to user ${userId}`)
      return { success: false, error: "Failed to update user" }
    }
    
    logger.info(`[Admin] Successfully granted promotional access to user ${userId}:`, updatedUser)
    
    return { success: true, data: updatedUser }
  } catch (error) {
    logger.error(`[Admin] Error granting promotional access to user ${userId}:`, error)
    return { success: false, error: String(error) }
  }
}

/**
 * Admin utility to end promotional access for a user
 * Reverts them to free plan but prevents trial usage
 * @param userId - The user's ID
 */
export async function endPromotionalAccess(userId: string) {
  try {
    logger.info(`[Admin] Ending promotional access for user ${userId}`)
    
    const [updatedUser] = await db
      .update(usersTable)
      .set({
        plan: "free",
        agentLimit: 1,
        concurrentAgentLimit: 0,
        trialAvailability: false, // Keep trial unavailable
        // Keep trialEndsAt for history
      })
      .where(eq(usersTable.id, userId))
      .returning({
        id: usersTable.id,
        email: usersTable.email,
        plan: usersTable.plan,
        trialAvailability: usersTable.trialAvailability,
      })
    
    if (!updatedUser) {
      logger.error(`[Admin] Failed to end promotional access for user ${userId}`)
      return { success: false, error: "Failed to update user" }
    }
    
    logger.info(`[Admin] Successfully ended promotional access for user ${userId}:`, updatedUser)
    
    return { success: true, data: updatedUser }
  } catch (error) {
    logger.error(`[Admin] Error ending promotional access for user ${userId}:`, error)
    return { success: false, error: String(error) }
  }
}