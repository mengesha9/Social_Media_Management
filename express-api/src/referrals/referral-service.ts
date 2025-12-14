import {
  agentsTable,
  and,
  db,
  eq,
  lt,
  ne,
  referralCodesTable,
  referralRewardsTable,
  referralsTable,
  referralTierConfigTable,
  sql,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import { nanoid } from "nanoid"

/**
 * Generate a unique referral code for a user
 * Format: REF-{random8chars} (e.g., REF-A4B2C8D1)
 */
async function generateUniqueReferralCode(): Promise<string> {
  const maxAttempts = 10

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // Generate a short, URL-safe code
    const randomPart = nanoid(8).toUpperCase()
    const code = `REF-${randomPart}`

    // Check if code already exists
    const existing = await db.query.referralCodesTable.findFirst({
      where: eq(referralCodesTable.code, code),
    })

    if (!existing) {
      return code
    }

    logger.warn(`Referral code collision on attempt ${attempt + 1}: ${code}`)
  }

  throw new Error("Failed to generate unique referral code after multiple attempts")
}

/**
 * Get or create a referral code for a user
 */
export async function getOrCreateReferralCode(userId: string): Promise<string> {
  try {
    // Check if user already has a referral code
    const existingCode = await db.query.referralCodesTable.findFirst({
      where: and(eq(referralCodesTable.userId, userId), eq(referralCodesTable.isActive, true)),
    })

    if (existingCode) {
      return existingCode.code
    }

    // Generate new code
    const code = await generateUniqueReferralCode()

    // Insert into database
    const [newCode] = await db
      .insert(referralCodesTable)
      .values({
        userId,
        code,
        isActive: true,
      })
      .returning()

    logger.info(`Created referral code for user ${userId}: ${code}`)

    return newCode.code
  } catch (error) {
    logger.error("Error getting or creating referral code", { error, userId })
    throw error
  }
}

/**
 * Track a new referral when someone signs up with a referral code
 */
export async function trackReferralSignup(
  referralCode: string,
  referredEmail: string,
  referredName: string,
  referredUserId?: string,
): Promise<{ success: boolean; referralId?: string; error?: string }> {
  try {
    // Validate referral code exists
    const codeRecord = await db.query.referralCodesTable.findFirst({
      where: and(eq(referralCodesTable.code, referralCode), eq(referralCodesTable.isActive, true)),
    })

    if (!codeRecord) {
      return { success: false, error: "Invalid referral code" }
    }

    // Check if referred user already has a referral (by userId if provided)
    // This is the primary check - if userId is provided, we check by userId first
    if (referredUserId) {
      const existingReferral = await db.query.referralsTable.findFirst({
        where: eq(referralsTable.referredUserId, referredUserId),
      })

      if (existingReferral) {
        logger.warn(`User ${referredUserId} already has a referral record`)
        return { success: false, error: "User already referred" }
      }
    }

    // Check if email already has a referral record (by email)
    // This prevents duplicate referrals if userId wasn't provided or to catch edge cases
    const existingReferralByEmail = await db.query.referralsTable.findFirst({
      where: eq(referralsTable.referredEmail, referredEmail),
    })

    if (existingReferralByEmail) {
      logger.warn(`Email ${referredEmail} already has a referral record`)
      return { success: false, error: "This email has already been referred" }
    }

    // Verify that referredUserId exists in users table if provided
    // This prevents foreign key constraint errors
    // Retry mechanism: Sometimes the Supabase trigger hasn't created the user record yet
    let finalReferredUserId: string | null = referredUserId || null
    if (referredUserId) {
      let userExists = await db.query.usersTable.findFirst({
        where: eq(usersTable.id, referredUserId),
      })

      // If user doesn't exist, wait a bit and retry (Supabase trigger might be delayed)
      if (!userExists) {
        logger.info(`User ${referredUserId} not found immediately, waiting for Supabase trigger...`)
        // Wait 500ms and retry once
        await new Promise((resolve) => setTimeout(resolve, 500))
        userExists = await db.query.usersTable.findFirst({
          where: eq(usersTable.id, referredUserId),
        })

        if (!userExists) {
          logger.warn(
            `User ${referredUserId} still does not exist after retry, creating referral without userId link`,
          )
          // We can still create the referral with just email/name, and update userId later
          finalReferredUserId = null
        } else {
          logger.info(`User ${referredUserId} found after retry`)
        }
      }
    }

    // Create referral record
    const [referral] = await db
      .insert(referralsTable)
      .values({
        referrerId: codeRecord.userId,
        referredUserId: finalReferredUserId,
        referralCode,
        status: "signup",
        referredEmail,
        referredName,
        signupAt: new Date(),
      })
      .returning()

    logger.info(`Tracked referral signup`, {
      referralId: referral.id,
      referrerId: codeRecord.userId,
      referredEmail,
      referredUserId: finalReferredUserId || "null (will be updated later)",
      hasUserIdLink: !!finalReferredUserId,
    })

    // If referral was created without userId, try to update it after a short delay
    if (!finalReferredUserId && referredUserId) {
      // Schedule an update attempt after 2 seconds
      setTimeout(async () => {
        try {
          const userExists = await db.query.usersTable.findFirst({
            where: eq(usersTable.id, referredUserId),
          })

          if (userExists) {
            await db
              .update(referralsTable)
              .set({
                referredUserId: referredUserId,
                updatedAt: new Date(),
              })
              .where(eq(referralsTable.id, referral.id))

            logger.info(`Updated referral ${referral.id} with userId ${referredUserId}`, {
              referralId: referral.id,
              referredUserId,
            })
          }
        } catch (updateError) {
          logger.error("Error updating referral with userId", {
            error: updateError,
            referralId: referral.id,
            referredUserId,
          })
        }
      }, 2000)
    }

    return { success: true, referralId: referral.id }
  } catch (error) {
    logger.error("Error tracking referral signup", { error, referralCode, referredEmail })
    return { success: false, error: "Failed to track referral" }
  }
}

/**
 * Update referral status when milestones are reached
 * Automatically creates rewards when status changes to verified or activated
 * Always ensures rewards exist when status is activated, even if already activated
 */
export async function updateReferralStatus(
  referredUserId: string,
  newStatus: "verified" | "activated",
): Promise<{ success: boolean; error?: string }> {
  try {
    const referral = await db.query.referralsTable.findFirst({
      where: eq(referralsTable.referredUserId, referredUserId),
    })

    if (!referral) {
      logger.warn(`No referral found for user ${referredUserId}`)
      return { success: false, error: "No referral found" }
    }

    const wasAlreadyAtStatus =
      referral.status === newStatus || (newStatus === "verified" && referral.status === "activated")
    const isStatusChange = referral.status !== newStatus

    // Prepare update data
    const updateData: any = {
      updatedAt: new Date(),
    }

    // Only update status if it's actually changing
    if (isStatusChange) {
      updateData.status = newStatus

      if (newStatus === "verified" && !referral.verifiedAt) {
        updateData.verifiedAt = new Date()
      } else if (newStatus === "activated" && !referral.activatedAt) {
        updateData.activatedAt = new Date()
      }

      // Update referral status
      await db.update(referralsTable).set(updateData).where(eq(referralsTable.id, referral.id))

      logger.info(`Updated referral status to ${newStatus}`, {
        referralId: referral.id,
        referredUserId,
        referrerId: referral.referrerId,
        previousStatus: referral.status,
      })
    } else {
      logger.debug(`Referral already at status ${referral.status}, ensuring rewards exist`, {
        referralId: referral.id,
        referredUserId,
        currentStatus: referral.status,
        requestedStatus: newStatus,
      })
    }

    // Always ensure rewards exist when status is verified or activated
    // This handles cases where rewards weren't created initially
    if (newStatus === "verified") {
      await calculateAndCreateVerificationReward(referral.id, referral.referrerId)
    }

    // If activated, always ensure activation reward exists
    // Also move any pending verification rewards to "earned" status
    if (newStatus === "activated") {
      // First, move any pending verification rewards to "earned"
      // These are rewards created when the referral was verified but not yet activated
      const pendingRewards = await db.query.referralRewardsTable.findMany({
        where: and(
          eq(referralRewardsTable.referralId, referral.id),
          eq(referralRewardsTable.referrerId, referral.referrerId),
          eq(referralRewardsTable.status, "pending"),
        ),
      })

      if (pendingRewards.length > 0) {
        await db
          .update(referralRewardsTable)
          .set({ status: "earned", updatedAt: new Date() })
          .where(
            and(
              eq(referralRewardsTable.referralId, referral.id),
              eq(referralRewardsTable.referrerId, referral.referrerId),
              eq(referralRewardsTable.status, "pending"),
            ),
          )

        logger.info(
          `Moved ${pendingRewards.length} pending rewards to earned for referral ${referral.id}`,
          {
            referralId: referral.id,
            referrerId: referral.referrerId,
            rewardsUpdated: pendingRewards.length,
          },
        )
      }

      // Create activation reward with "earned" status
      await calculateAndCreateReward(referral.id, referral.referrerId)
    }

    return { success: true }
  } catch (error) {
    logger.error("Error updating referral status", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      referredUserId,
      newStatus,
    })
    return { success: false, error: "Failed to update referral status" }
  }
}

/**
 * Calculate current tier based on number of activated referrals
 */
async function calculateCurrentTier(referrerId: string): Promise<"tier_1" | "tier_2" | "tier_3"> {
  // Count activated referrals
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(referralsTable)
    .where(and(eq(referralsTable.referrerId, referrerId), eq(referralsTable.status, "activated")))

  const activatedCount = Number(result[0]?.count || 0)

  // Determine tier
  if (activatedCount >= 10) {
    return "tier_3"
  } else if (activatedCount >= 4) {
    return "tier_2"
  } else {
    return "tier_1"
  }
}

/**
 * Calculate the tier at the time a specific referral was activated
 * This is important for historical accuracy - rewards should use the tier
 * that was active when the referral was activated, not the current tier
 */
async function calculateTierAtActivation(
  referrerId: string,
  referralActivatedAt: Date | null,
  excludeReferralId?: string,
): Promise<"tier_1" | "tier_2" | "tier_3"> {
  if (!referralActivatedAt) {
    // If no activation date, use current tier
    return await calculateCurrentTier(referrerId)
  }

  // Count how many referrals were activated BEFORE this one
  // This gives us the tier that was active when this referral was activated
  const conditions: any[] = [
    eq(referralsTable.referrerId, referrerId),
    eq(referralsTable.status, "activated"),
    lt(referralsTable.activatedAt, referralActivatedAt),
  ]

  if (excludeReferralId) {
    conditions.push(ne(referralsTable.id, excludeReferralId))
  }

  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(referralsTable)
    .where(and(...conditions))

  const activatedCountBeforeThis = Number(result[0]?.count || 0)

  // Determine tier based on count BEFORE this referral
  // This means:
  // - 0 activated before = Tier 1 (this is the 1st activation)
  // - 1-2 activated before = Tier 1 (this is 2nd or 3rd activation)
  // - 3-8 activated before = Tier 2 (this is 4th-9th activation)
  // - 9+ activated before = Tier 3 (this is 10th+ activation)
  if (activatedCountBeforeThis >= 9) {
    return "tier_3"
  } else if (activatedCountBeforeThis >= 3) {
    return "tier_2"
  } else {
    return "tier_1"
  }
}

/**
 * Calculate and create verification reward when referral is verified
 */
async function calculateAndCreateVerificationReward(
  referralId: string,
  referrerId: string,
): Promise<void> {
  try {
    // Check if verification reward already exists to prevent duplicates
    const existingRewards = await db.query.referralRewardsTable.findMany({
      where: and(
        eq(referralRewardsTable.referralId, referralId),
        eq(referralRewardsTable.referrerId, referrerId),
      ),
    })

    // Check if a verification reward already exists
    // Verification rewards typically mention "verification" in description or have $0 amount
    const hasVerificationReward = existingRewards.some((reward) => {
      const isVerificationReward =
        reward.rewardDescription.toLowerCase().includes("verification") ||
        Number(reward.rewardAmount || 0) === 0
      return isVerificationReward
    })

    if (hasVerificationReward) {
      logger.debug(`Verification reward already exists for referral ${referralId}`, {
        referralId,
        referrerId,
        existingRewardsCount: existingRewards.length,
      })
      return
    }

    // Get current tier (for consistency, use same tier calculation)
    const tier = await calculateCurrentTier(referrerId)

    // Get tier configuration
    const tierConfig = await db.query.referralTierConfigTable.findFirst({
      where: and(
        eq(referralTierConfigTable.tier, tier),
        eq(referralTierConfigTable.isActive, true),
      ),
    })

    if (!tierConfig) {
      logger.error(`No tier configuration found for ${tier}`)
      return
    }

    // Create verification reward for referrer if configured
    // Verification rewards should have status "pending" (for verified but not activated referrals)
    // Only create if reward amount is greater than 0 (skip $0 rewards)
    if (
      tierConfig.verificationRewardType &&
      tierConfig.verificationRewardAmount &&
      Number(tierConfig.verificationRewardAmount) > 0
    ) {
      await db.insert(referralRewardsTable).values({
        referralId,
        referrerId,
        rewardType: tierConfig.verificationRewardType,
        rewardAmount: tierConfig.verificationRewardAmount.toString(),
        rewardDescription:
          tierConfig.verificationRewardDescription ||
          "1-month platform credit for referral verification",
        status: "pending",
        tierAtEarning: tier,
      })

      logger.info(`Created verification reward for referrer ${referrerId}`, {
        referralId,
        tier,
        rewardType: tierConfig.verificationRewardType,
        rewardAmount: tierConfig.verificationRewardAmount,
      })
    } else {
      logger.debug(`Skipping verification reward creation (amount is 0 or not configured)`, {
        referralId,
        referrerId,
        tier,
        hasRewardType: !!tierConfig.verificationRewardType,
        rewardAmount: tierConfig.verificationRewardAmount,
      })
    }
  } catch (error) {
    logger.error("Error calculating and creating verification reward", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      referralId,
      referrerId,
    })
  }
}

/**
 * Calculate and create reward when referral is activated
 * Checks for existing rewards to prevent duplicates
 * Returns true if reward was created, false if it already existed
 */
async function calculateAndCreateReward(referralId: string, referrerId: string): Promise<boolean> {
  try {
    // Check if activation reward already exists for this referral
    // Get all rewards for this referral to check
    const existingRewards = await db.query.referralRewardsTable.findMany({
      where: and(
        eq(referralRewardsTable.referralId, referralId),
        eq(referralRewardsTable.referrerId, referrerId),
      ),
    })

    // Check if an activation reward already exists
    // Activation rewards have non-zero amounts and don't mention "verification"
    const hasActivationReward = existingRewards.some((reward) => {
      const isVerificationReward =
        reward.rewardDescription.toLowerCase().includes("verification") ||
        Number(reward.rewardAmount || 0) === 0

      // If it's not a verification reward and has a reward amount, it's an activation reward
      return !isVerificationReward && Number(reward.rewardAmount || 0) > 0
    })

    // If activation reward already exists, don't create duplicate
    if (hasActivationReward) {
      logger.info(`Activation reward already exists for referral ${referralId}`, {
        referralId,
        referrerId,
        existingRewardsCount: existingRewards.length,
      })
      return false
    }

    // Get the referral to find when it was activated
    const referral = await db.query.referralsTable.findFirst({
      where: eq(referralsTable.id, referralId),
    })

    if (!referral) {
      logger.error(`Referral not found: ${referralId}`)
      return false
    }

    // Calculate tier at the time this referral was activated
    // This ensures rewards use the correct tier amount based on when activation happened
    const tier = await calculateTierAtActivation(referrerId, referral.activatedAt, referralId)

    logger.info(`Calculated tier at activation for referral ${referralId}`, {
      referralId,
      referrerId,
      tier,
      activatedAt: referral.activatedAt,
      currentTier: await calculateCurrentTier(referrerId),
    })

    // Get tier configuration
    const tierConfig = await db.query.referralTierConfigTable.findFirst({
      where: and(
        eq(referralTierConfigTable.tier, tier),
        eq(referralTierConfigTable.isActive, true),
      ),
    })

    if (!tierConfig) {
      logger.error(`No tier configuration found for ${tier}`, {
        referralId,
        referrerId,
        tier,
      })

      // Log all available tier configs for debugging
      const allTierConfigs = await db.query.referralTierConfigTable.findMany()
      logger.error(`Available tier configs:`, {
        totalConfigs: allTierConfigs.length,
        availableTiers: allTierConfigs.map((tc) => ({
          tier: tc.tier,
          isActive: tc.isActive,
          minReferrals: tc.minReferrals,
          maxReferrals: tc.maxReferrals,
        })),
      })

      // If no tier configs exist at all, this is a critical error
      if (allTierConfigs.length === 0) {
        logger.error(
          `CRITICAL: No tier configurations exist in database! Tier configs must be seeded.`,
          {
            referralId,
            referrerId,
            tier,
          },
        )
      }

      return false
    }

    logger.info(`Found tier config for ${tier}`, {
      referralId,
      referrerId,
      tier,
      activationRewardType: tierConfig.activationRewardType,
      activationRewardAmount: tierConfig.activationRewardAmount,
    })

    // Validate that activation reward is configured
    if (!tierConfig.activationRewardType) {
      logger.error(`No activation reward type configured for tier ${tier}`, {
        referralId,
        referrerId,
        tier,
      })
      return false
    }

    // Validate reward amount for credit/cash types
    if (
      (tierConfig.activationRewardType === "credit" ||
        tierConfig.activationRewardType === "cash") &&
      (!tierConfig.activationRewardAmount || Number(tierConfig.activationRewardAmount) <= 0)
    ) {
      logger.error(`Invalid activation reward amount for tier ${tier}`, {
        referralId,
        referrerId,
        tier,
        rewardAmount: tierConfig.activationRewardAmount,
      })
      return false
    }

    // Create reward for referrer
    const [newReward] = await db
      .insert(referralRewardsTable)
      .values({
        referralId,
        referrerId,
        rewardType: tierConfig.activationRewardType,
        rewardAmount: tierConfig.activationRewardAmount?.toString() || null,
        rewardPercentage: tierConfig.activationRewardPercentage || null,
        rewardDescription: tierConfig.activationRewardDescription,
        status: "earned",
        tierAtEarning: tier,
      })
      .returning()

    logger.info(`Created activation reward for referrer ${referrerId}`, {
      referralId,
      referrerId,
      rewardId: newReward.id,
      tier,
      rewardType: tierConfig.activationRewardType,
      rewardAmount: tierConfig.activationRewardAmount,
    })

    return true
  } catch (error) {
    logger.error("Error calculating and creating reward", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      referralId,
      referrerId,
    })
    // Don't throw - we don't want to break the activation flow if reward creation fails
    return false
  }
}

/**
 * Ensure rewards exist for all activated referrals
 * This function retroactively creates missing rewards
 */
export async function ensureRewardsForActivatedReferrals(referrerId: string): Promise<{
  created: number
  skipped: number
  errors: number
  fixed: number
}> {
  let created = 0
  let skipped = 0
  let errors = 0
  let fixed = 0

  try {
    // Get all activated referrals for this referrer
    const activatedReferrals = await db.query.referralsTable.findMany({
      where: and(eq(referralsTable.referrerId, referrerId), eq(referralsTable.status, "activated")),
      with: {
        rewards: true,
      },
    })

    // Get tier configs to identify activation reward patterns
    const tierConfigs = await db.query.referralTierConfigTable.findMany({
      where: eq(referralTierConfigTable.isActive, true),
    })

    for (const referral of activatedReferrals) {
      // Check if activation reward already exists
      // Activation rewards have non-zero amounts and don't mention "verification"
      const hasActivationReward = referral.rewards.some((reward) => {
        // Verification rewards typically have $0.00 or mention "verification"
        const isVerificationReward =
          reward.rewardDescription.toLowerCase().includes("verification") ||
          Number(reward.rewardAmount || 0) === 0

        // If it's not a verification reward and has a reward amount, it's likely an activation reward
        return !isVerificationReward && Number(reward.rewardAmount || 0) > 0
      })

      if (hasActivationReward) {
        // Even if reward exists, verify it has the correct amount based on tier at activation
        // This fixes rewards that were created with the wrong tier
        const existingActivationReward = referral.rewards.find((reward) => {
          const isVerificationReward =
            reward.rewardDescription.toLowerCase().includes("verification") ||
            Number(reward.rewardAmount || 0) === 0
          return !isVerificationReward && Number(reward.rewardAmount || 0) > 0
        })

        if (existingActivationReward) {
          // Calculate what the tier should have been at activation
          const correctTier = await calculateTierAtActivation(
            referrerId,
            referral.activatedAt,
            referral.id,
          )

          // Get the correct tier config
          const correctTierConfig = tierConfigs.find((tc) => tc.tier === correctTier && tc.isActive)

          if (correctTierConfig && correctTierConfig.activationRewardAmount) {
            const correctAmount = Number(correctTierConfig.activationRewardAmount)
            const currentAmount = Number(existingActivationReward.rewardAmount || 0)

            // If amounts don't match, update the reward
            if (correctAmount !== currentAmount) {
              logger.info(
                `Fixing reward amount for referral ${referral.id}: ${currentAmount} -> ${correctAmount} (tier: ${correctTier})`,
                {
                  referralId: referral.id,
                  referrerId,
                  currentAmount,
                  correctAmount,
                  currentTier: existingActivationReward.tierAtEarning,
                  correctTier,
                },
              )

              await db
                .update(referralRewardsTable)
                .set({
                  rewardAmount: correctTierConfig.activationRewardAmount.toString(),
                  tierAtEarning: correctTier,
                  updatedAt: new Date(),
                })
                .where(eq(referralRewardsTable.id, existingActivationReward.id))

              fixed++
            }
          }
        }

        skipped++
        continue
      }

      // Create missing reward
      try {
        logger.info(`Attempting to create reward for referral ${referral.id}`, {
          referralId: referral.id,
          referrerId,
          referralStatus: referral.status,
          activatedAt: referral.activatedAt,
        })

        const rewardCreated = await calculateAndCreateReward(referral.id, referrerId)

        if (rewardCreated) {
          created++
          logger.info(`Successfully created reward for referral ${referral.id}`, {
            referralId: referral.id,
            referrerId,
          })
        } else {
          skipped++
          logger.warn(`Reward creation returned false for referral ${referral.id}`, {
            referralId: referral.id,
            referrerId,
          })
        }
      } catch (error) {
        logger.error("Error creating reward for activated referral", {
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          referralId: referral.id,
          referrerId,
        })
        errors++
      }
    }

    if (created > 0) {
      logger.info(`Created ${created} missing rewards for referrer ${referrerId}`, {
        referrerId,
        created,
        skipped,
        errors,
      })
    }

    // Always clean up duplicate activation rewards (keep only the one with correct tier/amount)
    // This runs even if no new rewards were created, to catch any existing duplicates
    const cleanupResult = await cleanupDuplicateActivationRewards(referrerId).catch((error) => {
      logger.error("Error in cleanupDuplicateActivationRewards", {
        error: error instanceof Error ? error.message : String(error),
        referrerId,
      })
      return { cleaned: 0, deleted: 0 }
    })

    if (cleanupResult.deleted > 0) {
      logger.info(`Cleanup removed ${cleanupResult.deleted} duplicate rewards`, {
        referrerId,
        deleted: cleanupResult.deleted,
        cleaned: cleanupResult.cleaned,
      })
    }

    return { created, skipped, errors, fixed }
  } catch (error) {
    logger.error("Error ensuring rewards for activated referrals", {
      error: error instanceof Error ? error.message : String(error),
      referrerId,
    })
    throw error
  }
}

/**
 * Clean up duplicate activation rewards for a referrer
 * Keeps only one activation reward per referral (the one with correct tier/amount)
 * Deletes duplicates
 */
async function cleanupDuplicateActivationRewards(referrerId: string): Promise<{
  cleaned: number
  deleted: number
}> {
  let cleaned = 0
  let deleted = 0

  try {
    // Get all activated referrals for this referrer
    const activatedReferrals = await db.query.referralsTable.findMany({
      where: and(eq(referralsTable.referrerId, referrerId), eq(referralsTable.status, "activated")),
    })

    for (const referral of activatedReferrals) {
      // Get all rewards for this referral
      const allRewards = await db.query.referralRewardsTable.findMany({
        where: and(
          eq(referralRewardsTable.referralId, referral.id),
          eq(referralRewardsTable.referrerId, referrerId),
        ),
      })

      // Find activation rewards (non-zero, non-verification)
      const activationRewards = allRewards.filter((reward) => {
        const isVerificationReward =
          reward.rewardDescription.toLowerCase().includes("verification") ||
          Number(reward.rewardAmount || 0) === 0
        return !isVerificationReward && Number(reward.rewardAmount || 0) > 0
      })

      // If there are multiple activation rewards, keep only the correct one
      if (activationRewards.length > 1) {
        logger.warn(
          `Found ${activationRewards.length} activation rewards for referral ${referral.id}`,
          {
            referralId: referral.id,
            referrerId,
            rewards: activationRewards.map((r) => ({
              id: r.id,
              amount: r.rewardAmount,
              tier: r.tierAtEarning,
            })),
          },
        )

        // Calculate what the correct tier should be
        const correctTier = await calculateTierAtActivation(
          referrerId,
          referral.activatedAt,
          referral.id,
        )

        // Get correct tier config
        const tierConfig = await db.query.referralTierConfigTable.findFirst({
          where: and(
            eq(referralTierConfigTable.tier, correctTier),
            eq(referralTierConfigTable.isActive, true),
          ),
        })

        if (tierConfig && tierConfig.activationRewardAmount) {
          const correctAmount = Number(tierConfig.activationRewardAmount)

          // Find the reward with the correct amount and tier
          const correctReward = activationRewards.find(
            (r) => Number(r.rewardAmount || 0) === correctAmount && r.tierAtEarning === correctTier,
          )

          if (correctReward) {
            // If there are multiple rewards with the same correct amount/tier, keep the oldest one (earliest created_at)
            // Sort by created_at to get the oldest
            const sortedByDate = activationRewards.sort((a, b) => {
              const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0
              const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0
              return dateA - dateB
            })

            // Keep the oldest reward that matches the correct amount/tier
            const rewardToKeep =
              sortedByDate.find(
                (r) =>
                  Number(r.rewardAmount || 0) === correctAmount && r.tierAtEarning === correctTier,
              ) || correctReward

            // Delete all other activation rewards (including duplicates with same amount/tier)
            const rewardsToDelete = activationRewards.filter((r) => r.id !== rewardToKeep.id)
            for (const reward of rewardsToDelete) {
              await db.delete(referralRewardsTable).where(eq(referralRewardsTable.id, reward.id))
              deleted++
              logger.info(`Deleted duplicate activation reward ${reward.id}`, {
                referralId: referral.id,
                rewardId: reward.id,
                amount: reward.rewardAmount,
                tier: reward.tierAtEarning,
                correctAmount,
                correctTier,
                keptRewardId: rewardToKeep.id,
              })
            }
            cleaned++
          } else {
            // No correct reward found, update the oldest one to be correct and delete others
            // Sort by created_at to get the oldest
            const sortedByDate = activationRewards.sort((a, b) => {
              const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0
              const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0
              return dateA - dateB
            })
            const oldestReward = sortedByDate[0]

            await db
              .update(referralRewardsTable)
              .set({
                rewardAmount: tierConfig.activationRewardAmount.toString(),
                tierAtEarning: correctTier,
                updatedAt: new Date(),
              })
              .where(eq(referralRewardsTable.id, oldestReward.id))

            // Delete all other activation rewards
            const rewardsToDelete = activationRewards.filter((r) => r.id !== oldestReward.id)
            for (const reward of rewardsToDelete) {
              await db.delete(referralRewardsTable).where(eq(referralRewardsTable.id, reward.id))
              deleted++
              logger.info(
                `Deleted duplicate activation reward ${reward.id} (updated oldest to correct)`,
                {
                  referralId: referral.id,
                  rewardId: reward.id,
                  amount: reward.rewardAmount,
                  correctAmount: tierConfig.activationRewardAmount,
                },
              )
            }
            cleaned++
          }
        }
      }
    }

    if (cleaned > 0) {
      logger.info(`Cleaned up duplicate activation rewards for referrer ${referrerId}`, {
        referrerId,
        cleaned,
        deleted,
      })
    }

    return { cleaned, deleted }
  } catch (error) {
    logger.error("Error cleaning up duplicate activation rewards", {
      error: error instanceof Error ? error.message : String(error),
      referrerId,
    })
    return { cleaned, deleted }
  }
}

/**
 * Get referral statistics for a user
 * Automatically ensures rewards exist for activated referrals
 */
export async function getReferralStats(userId: string): Promise<{
  totalReferrals: number
  signupReferrals: number
  verifiedReferrals: number
  activatedReferrals: number
  pendingCommissions: string
  lifetimeEarnings: string
  currentTier: "tier_1" | "tier_2" | "tier_3"
  nextTier?: {
    tier: "tier_2" | "tier_3"
    referralsNeeded: number
  }
}> {
  try {
    // First, sync referral statuses based on actual user state in database
    await syncReferralStatuses(userId).catch((error) => {
      logger.error("Error syncing referral statuses in getReferralStats", {
        error: error instanceof Error ? error.message : String(error),
        userId,
      })
      // Don't throw - continue to calculate stats even if sync fails
    })

    // Then, ensure rewards exist for all activated referrals
    // This handles cases where rewards weren't created initially
    // This also cleans up duplicate rewards
    const rewardSyncResult = await ensureRewardsForActivatedReferrals(userId)

    logger.info(`Reward sync result for user ${userId}`, {
      userId,
      created: rewardSyncResult.created,
      skipped: rewardSyncResult.skipped,
      errors: rewardSyncResult.errors,
    })

    // Get all referrals
    const allReferrals = await db.query.referralsTable.findMany({
      where: eq(referralsTable.referrerId, userId),
    })

    const signupReferrals = allReferrals.filter((r) => r.status === "signup").length
    const verifiedReferrals = allReferrals.filter((r) => r.status === "verified").length
    const activatedReferrals = allReferrals.filter((r) => r.status === "activated").length

    // Get rewards WITH their associated referrals to check referral status
    const rewardsWithReferrals = await db.query.referralRewardsTable.findMany({
      where: eq(referralRewardsTable.referrerId, userId),
      with: {
        referral: true,
      },
    })

    logger.info(`Rewards query result for user ${userId}`, {
      userId,
      totalRewards: rewardsWithReferrals.length,
      rewardsByStatus: {
        earned: rewardsWithReferrals.filter((r) => r.status === "earned").length,
        pending: rewardsWithReferrals.filter((r) => r.status === "pending").length,
      },
      rewardDetails: rewardsWithReferrals.map((r) => ({
        id: r.id,
        referralId: r.referralId,
        status: r.status,
        amount: r.rewardAmount,
        description: r.rewardDescription,
        referralStatus: r.referral?.status,
      })),
    })

    // FIXED: Pending commissions - rewards with status "pending" AND referral status "verified"
    const pendingRewards = rewardsWithReferrals.filter(
      (r) => r.status === "pending" && r.referral?.status === "verified",
    )
    const pendingCommissions = pendingRewards.reduce((sum, r) => {
      const amount = Number(r.rewardAmount || 0)
      logger.debug(
        `Adding pending reward amount: ${amount} from reward ${r.id} (referral status: ${r.referral?.status})`,
        {
          rewardId: r.id,
          rewardAmount: r.rewardAmount,
          parsedAmount: amount,
          referralStatus: r.referral?.status,
        },
      )
      return sum + amount
    }, 0)

    // FIXED: Lifetime earnings - only activation rewards (non-zero, non-verification) with status "earned" AND referral status "activated"
    const earnedRewards = rewardsWithReferrals.filter((r) => {
      // Must be earned status and activated referral
      if (r.status !== "earned" || r.referral?.status !== "activated") {
        return false
      }

      // Exclude verification rewards ($0 or mention "verification")
      const isVerificationReward =
        r.rewardDescription.toLowerCase().includes("verification") ||
        Number(r.rewardAmount || 0) === 0

      // Only count activation rewards (non-zero, non-verification)
      return !isVerificationReward && Number(r.rewardAmount || 0) > 0
    })

    const lifetimeEarnings = earnedRewards.reduce((sum, r) => {
      const amount = Number(r.rewardAmount || 0)
      logger.debug(
        `Adding earned activation reward amount: ${amount} from reward ${r.id} (referral status: ${r.referral?.status})`,
        {
          rewardId: r.id,
          rewardAmount: r.rewardAmount,
          parsedAmount: amount,
          referralStatus: r.referral?.status,
          description: r.rewardDescription,
        },
      )
      return sum + amount
    }, 0)

    logger.info(`Calculated commissions for user ${userId} (FIXED LOGIC)`, {
      userId,
      pendingCommissions,
      pendingRewardsCount: pendingRewards.length,
      pendingRewardsFiltered: `${pendingRewards.length} out of ${rewardsWithReferrals.filter((r) => r.status === "pending").length} pending rewards`,
      lifetimeEarnings,
      earnedRewardsCount: earnedRewards.length,
      earnedRewardsFiltered: `${earnedRewards.length} out of ${rewardsWithReferrals.filter((r) => r.status === "earned").length} earned rewards`,
    })

    // Calculate current and next tier
    const currentTier = await calculateCurrentTier(userId)

    let nextTier
    if (currentTier === "tier_1") {
      nextTier = { tier: "tier_2" as const, referralsNeeded: 4 - activatedReferrals }
    } else if (currentTier === "tier_2") {
      nextTier = { tier: "tier_3" as const, referralsNeeded: 10 - activatedReferrals }
    }

    return {
      totalReferrals: allReferrals.length,
      signupReferrals,
      verifiedReferrals,
      activatedReferrals,
      pendingCommissions: pendingCommissions.toFixed(2),
      lifetimeEarnings: lifetimeEarnings.toFixed(2),
      currentTier,
      nextTier,
    }
  } catch (error) {
    logger.error("Error getting referral stats", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      userId,
    })
    throw error
  }
}

/**
 * Sync referral status based on actual user state in database
 * Checks if referred user is verified or has agents and updates status accordingly
 */
export async function syncReferralStatuses(referrerId: string): Promise<{
  synced: number
  updated: number
  errors: number
}> {
  let synced = 0
  let updated = 0
  let errors = 0

  try {
    // Get all referrals for this referrer
    const referrals = await db.query.referralsTable.findMany({
      where: eq(referralsTable.referrerId, referrerId),
    })

    logger.info(`Syncing referral statuses for referrer ${referrerId}`, {
      referrerId,
      totalReferrals: referrals.length,
    })

    for (const referral of referrals) {
      try {
        synced++

        // Skip if no referredUserId (referral not yet completed)
        // BUT: If referral is already activated, we should preserve it even if user is deleted
        if (!referral.referredUserId) {
          // If referral is activated but has no userId, it means the user was deleted
          // We should preserve the activated status and rewards
          if (referral.status === "activated") {
            logger.debug(
              `Referral ${referral.id} is activated but user is deleted - preserving status`,
              {
                referralId: referral.id,
                status: referral.status,
              },
            )
            // Verify rewards still exist
            const existingRewards = await db.query.referralRewardsTable.findMany({
              where: and(
                eq(referralRewardsTable.referralId, referral.id),
                eq(referralRewardsTable.referrerId, referrerId),
              ),
            })
            const hasActivationReward = existingRewards.some((reward) => {
              const isVerificationReward =
                reward.rewardDescription.toLowerCase().includes("verification") ||
                Number(reward.rewardAmount || 0) === 0
              return !isVerificationReward && Number(reward.rewardAmount || 0) > 0
            })
            if (!hasActivationReward) {
              logger.warn(
                `Activated referral ${referral.id} has no activation reward (user deleted)`,
                {
                  referralId: referral.id,
                  referrerId,
                },
              )
            }
          }
          continue
        }

        // Get the referred user's actual state from database
        const referredUser = await db.query.usersTable.findFirst({
          where: eq(usersTable.id, referral.referredUserId),
        })

        // If user is deleted but referral is activated, preserve the status
        if (!referredUser) {
          if (referral.status === "activated") {
            logger.debug(
              `Referred user deleted but referral ${referral.id} is activated - preserving status`,
              {
                referralId: referral.id,
                referredUserId: referral.referredUserId,
                status: referral.status,
              },
            )
            // Verify rewards still exist
            const existingRewards = await db.query.referralRewardsTable.findMany({
              where: and(
                eq(referralRewardsTable.referralId, referral.id),
                eq(referralRewardsTable.referrerId, referrerId),
              ),
            })
            const hasActivationReward = existingRewards.some((reward) => {
              const isVerificationReward =
                reward.rewardDescription.toLowerCase().includes("verification") ||
                Number(reward.rewardAmount || 0) === 0
              return !isVerificationReward && Number(reward.rewardAmount || 0) > 0
            })
            if (!hasActivationReward) {
              logger.warn(
                `Activated referral ${referral.id} has no activation reward (user deleted)`,
                {
                  referralId: referral.id,
                  referrerId,
                },
              )
            }
          } else {
            logger.warn(
              `Referred user not found for referral ${referral.id} (status: ${referral.status})`,
              {
                referralId: referral.id,
                referredUserId: referral.referredUserId,
                status: referral.status,
              },
            )
          }
          continue
        }

        // Check if user has created agents (activation requirement)
        const hasAgent = await db.query.agentsTable.findFirst({
          where: eq(agentsTable.userId, referral.referredUserId),
        })

        const isVerified = referredUser.emailVerified === true
        const isActivated = !!hasAgent

        logger.debug(`Checking referral ${referral.id} status`, {
          referralId: referral.id,
          referredUserId: referral.referredUserId,
          currentStatus: referral.status,
          isVerified,
          isActivated,
        })

        // IMPORTANT: Once a referral is "activated", it should NEVER be downgraded
        // Even if the user deletes their agents or account, the activation status is permanent
        // This preserves historical earnings and prevents loss of rewards
        if (referral.status === "activated") {
          logger.debug(
            `Referral ${referral.id} is already activated - status is permanent, skipping sync`,
            {
              referralId: referral.id,
              referredUserId: referral.referredUserId,
              hasReferredUser: !!referredUser,
            },
          )
          // Even if status is correct, ensure rewards exist (only if user still exists)
          // If user is deleted, rewards should already exist and won't be affected
          if (referral.referredUserId && referredUser) {
            await updateReferralStatus(referral.referredUserId, "activated").catch((error) => {
              logger.error("Error ensuring rewards for already-activated referral", {
                error: error instanceof Error ? error.message : String(error),
                referralId: referral.id,
              })
            })
          } else {
            // User is deleted, but referral and rewards should still exist
            // Just verify rewards exist for this referral
            const existingRewards = await db.query.referralRewardsTable.findMany({
              where: and(
                eq(referralRewardsTable.referralId, referral.id),
                eq(referralRewardsTable.referrerId, referrerId),
              ),
            })
            const hasActivationReward = existingRewards.some((reward) => {
              const isVerificationReward =
                reward.rewardDescription.toLowerCase().includes("verification") ||
                Number(reward.rewardAmount || 0) === 0
              return !isVerificationReward && Number(reward.rewardAmount || 0) > 0
            })
            if (!hasActivationReward) {
              logger.warn(
                `Activated referral ${referral.id} has no activation reward (user may be deleted)`,
                {
                  referralId: referral.id,
                  referrerId,
                  hasReferredUser: false,
                },
              )
            }
          }
          continue
        }

        // Determine what the status should be (only for signup or verified referrals)
        let targetStatus: "signup" | "verified" | "activated" = "signup"
        if (isActivated) {
          targetStatus = "activated"
        } else if (isVerified) {
          targetStatus = "verified"
        }

        // Update if status needs to change (only upgrade, never downgrade)
        if (referral.status !== targetStatus) {
          logger.info(`Updating referral status from ${referral.status} to ${targetStatus}`, {
            referralId: referral.id,
            referredUserId: referral.referredUserId,
            previousStatus: referral.status,
            newStatus: targetStatus,
            isVerified,
            isActivated,
          })

          // Use updateReferralStatus to ensure rewards are created
          // TypeScript knows targetStatus can't be "activated" here because we already handled that case above
          if (targetStatus === "verified") {
            await updateReferralStatus(referral.referredUserId!, "verified")
            updated++
          } else if (targetStatus === "activated") {
            // This shouldn't happen due to the check above, but handle it just in case
            await updateReferralStatus(referral.referredUserId!, "activated")
            updated++
          } else {
            // If downgrading (shouldn't happen, but handle it)
            await db
              .update(referralsTable)
              .set({
                status: targetStatus,
                updatedAt: new Date(),
              })
              .where(eq(referralsTable.id, referral.id))
            updated++
          }
        } else {
          // Even if status is correct, ensure rewards exist
          // Note: If status is "activated", we already handled it above and continued
          // So here we only need to handle "verified" status
          if (targetStatus === "verified" && referral.referredUserId) {
            await updateReferralStatus(referral.referredUserId, "verified")
          }
        }
      } catch (error) {
        errors++
        logger.error(`Error syncing referral ${referral.id}`, {
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          referralId: referral.id,
        })
      }
    }

    logger.info(`Completed syncing referral statuses for referrer ${referrerId}`, {
      referrerId,
      synced,
      updated,
      errors,
    })

    return { synced, updated, errors }
  } catch (error) {
    logger.error("Error syncing referral statuses", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      referrerId,
    })
    throw error
  }
}

/**
 * Get detailed list of referrals for a user
 * Automatically syncs referral statuses and ensures rewards exist before returning
 */
export async function getUserReferrals(userId: string) {
  try {
    // First sync referral statuses based on actual user state
    await syncReferralStatuses(userId).catch((error) => {
      logger.error("Error syncing referral statuses in getUserReferrals", {
        error: error instanceof Error ? error.message : String(error),
        userId,
      })
      // Don't throw - continue to return referrals even if sync fails
    })

    // Then ensure rewards exist for all activated referrals
    // This also cleans up duplicate rewards
    await ensureRewardsForActivatedReferrals(userId).catch((error) => {
      logger.error("Error ensuring rewards in getUserReferrals", {
        error: error instanceof Error ? error.message : String(error),
        userId,
      })
      // Don't throw - continue to return referrals even if reward sync fails
    })

    const referrals = await db.query.referralsTable.findMany({
      where: eq(referralsTable.referrerId, userId),
      with: {
        referredUser: true,
        rewards: true,
      },
      orderBy: (referrals, { desc }) => [desc(referrals.createdAt)],
    })

    return referrals
  } catch (error) {
    logger.error("Error getting user referrals", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      userId,
    })
    throw error
  }
}

/**
 * Get all tier configurations
 */
export async function getTierConfigs() {
  try {
    const configs = await db.query.referralTierConfigTable.findMany({
      where: eq(referralTierConfigTable.isActive, true),
      orderBy: (tiers, { asc }) => [asc(tiers.minReferrals)],
    })

    return configs
  } catch (error) {
    logger.error("Error getting tier configs", { error })
    throw error
  }
}

/**
 * Get referral discount for a referred user
 * Returns discount percentage if user was referred and discount is configured
 */
export async function getReferralDiscount(userId: string): Promise<number | null> {
  try {
    // Check if user has a referral record
    const referral = await db.query.referralsTable.findFirst({
      where: eq(referralsTable.referredUserId, userId),
    })

    if (!referral) {
      return null // User was not referred
    }

    // Get referrer's current tier
    const tier = await calculateCurrentTier(referral.referrerId)

    // Get tier configuration
    const tierConfig = await db.query.referralTierConfigTable.findFirst({
      where: and(
        eq(referralTierConfigTable.tier, tier),
        eq(referralTierConfigTable.isActive, true),
      ),
    })

    if (!tierConfig || tierConfig.referredUserRewardType !== "discount") {
      return null
    }

    return tierConfig.referredUserRewardPercentage || null
  } catch (error) {
    logger.error("Error getting referral discount", { error, userId })
    return null
  }
}
