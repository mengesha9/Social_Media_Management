/**
 * DEPRECATED: This file contains the old Express route handlers for referrals.
 * All referral endpoints have been migrated to tRPC.
 *
 * See: express-api/src/trpc/routers/referral-router.ts
 * Implementation files:
 * - express-api/src/referrals/referral-user-utils.ts
 * - express-api/src/referrals/referral-admin-utils.ts
 * - express-api/src/referrals/referral-milestone-utils.ts
 * - express-api/src/referrals/referral-admin-export-utils.ts
 *
 * This file is kept for reference only. All handlers are no longer used.
 * The old Express router (referral-router.ts) has been commented out.
 */

import {
  and,
  db,
  eq,
  gte,
  inArray,
  lte,
  referralCodesTable,
  referralRewardsTable,
  referralsTable,
  referralTierConfigTable,
  sql,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import { createClient } from "@supabase/supabase-js"
import { desc } from "drizzle-orm"
import { Request, Response } from "express"
import {
  ensureRewardsForActivatedReferrals,
  getOrCreateReferralCode,
  getReferralDiscount,
  getReferralStats,
  getTierConfigs,
  getUserReferrals,
  trackReferralSignup,
  updateReferralStatus,
} from "./referral-service"
import {
  trackAgentCreation,
  trackEmailVerification,
  trackOnboardingCompletion,
  triggerActivationCheck,
} from "./referral-tracking"

// Helper function to calculate tier for a referrer (duplicated from referral-service for use in handlers)
async function calculateCurrentTier(referrerId: string): Promise<"tier_1" | "tier_2" | "tier_3"> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(referralsTable)
    .where(and(eq(referralsTable.referrerId, referrerId), eq(referralsTable.status, "activated")))

  const activatedCount = Number(result[0]?.count || 0)

  if (activatedCount >= 10) {
    return "tier_3"
  } else if (activatedCount >= 4) {
    return "tier_2"
  } else {
    return "tier_1"
  }
}

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE

if (!supabaseUrl || !supabaseServiceKey) {
  logger.error("Missing Supabase configuration", {
    hasSupabaseUrl: !!supabaseUrl,
    hasServiceKey: !!supabaseServiceKey,
  })
}

/**
 * Helper function to extract userId from Authorization header
 * Returns userId if valid token, null otherwise
 */
async function getUserIdFromRequest(req: Request): Promise<string | null> {
  // First check if already attached by middleware
  if ((req as any).userId) {
    return (req as any).userId
  }

  // Try to get from Authorization header
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null
  }

  try {
    if (!supabaseUrl || !supabaseServiceKey) {
      logger.error("Cannot extract userId: Supabase configuration missing")
      return null
    }

    const token = authHeader.substring(7)
    const supabase = createClient(supabaseUrl, supabaseServiceKey)
    const response = await supabase.auth.getUser(token)

    if (!response) {
      logger.debug("No response from supabase.auth.getUser")
      return null
    }

    const { data, error } = response

    if (error) {
      logger.debug("Failed to get user from token", { error: error.message })
      return null
    }

    if (!data || !data.user) {
      logger.debug("No user data returned from token")
      return null
    }

    if (!data.user.id) {
      logger.error("User object exists but has no id property", { user: data.user })
      return null
    }

    return data.user.id
  } catch (error) {
    logger.error("Error extracting userId from token", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    return null
  }
}

/**
 * GET /api/referrals/code
 * Get or create referral code for authenticated user
 */
export async function getReferralCode(req: Request, res: Response) {
  try {
    const userId = await getUserIdFromRequest(req)

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" })
    }

    const code = await getOrCreateReferralCode(userId)

    return res.status(200).json({
      success: true,
      data: { code },
    })
  } catch (error) {
    logger.error("Error in getReferralCode", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    return res.status(500).json({
      success: false,
      error: "Failed to get referral code",
    })
  }
}

/**
 * GET /api/referrals/stats
 * Get referral statistics for authenticated user
 */
export async function getReferralStatsHandler(req: Request, res: Response) {
  try {
    const userId = await getUserIdFromRequest(req)

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" })
    }

    const stats = await getReferralStats(userId)

    return res.status(200).json({
      success: true,
      data: stats,
    })
  } catch (error) {
    logger.error("Error in getReferralStatsHandler", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    return res.status(500).json({
      success: false,
      error: "Failed to get referral stats",
    })
  }
}

/**
 * GET /api/referrals/list
 * Get list of referrals for authenticated user
 */
export async function getReferralsList(req: Request, res: Response) {
  try {
    const userId = await getUserIdFromRequest(req)

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" })
    }

    const referrals = await getUserReferrals(userId)

    return res.status(200).json({
      success: true,
      data: referrals,
    })
  } catch (error) {
    logger.error("Error in getReferralsList", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    return res.status(500).json({
      success: false,
      error: "Failed to get referrals list",
    })
  }
}

/**
 * GET /api/referrals/tiers
 * Get tier configurations
 */
export async function getTiersHandler(req: Request, res: Response) {
  try {
    const tiers = await getTierConfigs()

    return res.status(200).json({
      success: true,
      data: tiers,
    })
  } catch (error) {
    logger.error("Error in getTiersHandler", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to get tier configurations",
    })
  }
}

/**
 * GET /api/referrals/discount
 * Get referral discount for current user (if they were referred)
 */
export async function getReferralDiscountHandler(req: Request, res: Response) {
  try {
    // Try to get userId from query param (for internal service calls)
    let userId = req.query.userId as string | undefined

    // If not in query, try to get from auth header
    if (!userId) {
      userId = (await getUserIdFromRequest(req)) || undefined
    }

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized",
      })
    }

    const discount = await getReferralDiscount(userId)

    return res.status(200).json({
      success: true,
      data: { discount },
    })
  } catch (error) {
    logger.error("Error in getReferralDiscountHandler", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to get referral discount",
    })
  }
}

/**
 * POST /api/referrals/track
 * Track a new referral (called during signup)
 */
export async function trackReferral(req: Request, res: Response) {
  try {
    const { referralCode, referredEmail, referredName, referredUserId } = req.body || {}

    logger.info("Track referral request received", {
      referralCode,
      referredEmail,
      referredName,
      referredUserId,
      hasAllFields: !!(referralCode && referredEmail && referredName),
    })

    if (!referralCode || !referredEmail || !referredName) {
      logger.warn("Missing required fields in trackReferral", {
        hasReferralCode: !!referralCode,
        hasReferredEmail: !!referredEmail,
        hasReferredName: !!referredName,
      })
      return res.status(400).json({
        success: false,
        error: "Missing required fields",
      })
    }

    const result = await trackReferralSignup(
      referralCode,
      referredEmail,
      referredName,
      referredUserId,
    )

    if (!result.success) {
      logger.warn("trackReferralSignup failed", {
        error: result.error,
        referralCode,
        referredEmail,
        referredUserId,
      })
      return res.status(400).json({
        success: false,
        error: result.error,
      })
    }

    logger.info("Referral tracked successfully", {
      referralId: result.referralId,
      referralCode,
      referredEmail,
    })

    return res.status(200).json({
      success: true,
      data: { referralId: result.referralId },
    })
  } catch (error) {
    logger.error("Error in trackReferral", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    return res.status(500).json({
      success: false,
      error: "Failed to track referral",
    })
  }
}

/**
 * POST /api/referrals/milestone/verified
 * Track email verification milestone
 */
export async function trackVerifiedMilestone(req: Request, res: Response) {
  try {
    const { userId } = req.body || {}

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: "User ID is required",
      })
    }

    await trackEmailVerification(userId)

    return res.status(200).json({
      success: true,
    })
  } catch (error) {
    logger.error("Error in trackVerifiedMilestone", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to track verification milestone",
    })
  }
}

/**
 * POST /api/referrals/milestone/agent-created
 * Track agent creation milestone
 */
export async function trackAgentCreatedMilestone(req: Request, res: Response) {
  try {
    const { userId } = req.body || {}

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: "User ID is required",
      })
    }

    await trackAgentCreation(userId)

    return res.status(200).json({
      success: true,
    })
  } catch (error) {
    logger.error("Error in trackAgentCreatedMilestone", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to track agent creation milestone",
    })
  }
}

/**
 * POST /api/referrals/milestone/onboarding-completed
 * Track onboarding completion milestone
 */
export async function trackOnboardingCompletedMilestone(req: Request, res: Response) {
  try {
    const { userId } = req.body || {}

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: "User ID is required",
      })
    }

    await trackOnboardingCompletion(userId)

    return res.status(200).json({
      success: true,
    })
  } catch (error) {
    logger.error("Error in trackOnboardingCompletedMilestone", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to track onboarding completion milestone",
    })
  }
}

/**
 * POST /api/referrals/validate
 * Validate a referral code (public endpoint)
 */
export async function validateReferralCode(req: Request, res: Response) {
  try {
    const { code } = req.body || {}

    if (!code) {
      return res.status(400).json({
        success: false,
        error: "Referral code is required",
      })
    }

    const referralCodeResult = await db
      .select({
        id: referralCodesTable.id,
        code: referralCodesTable.code,
        userId: referralCodesTable.userId,
        isActive: referralCodesTable.isActive,
        userFullName: usersTable.fullName,
      })
      .from(referralCodesTable)
      .innerJoin(usersTable, eq(referralCodesTable.userId, usersTable.id))
      .where(eq(referralCodesTable.code, code))
      .limit(1)

    const referralCode = referralCodeResult[0]

    if (!referralCode || !referralCode.isActive) {
      return res.status(404).json({
        success: false,
        error: "Invalid or inactive referral code",
      })
    }

    return res.status(200).json({
      success: true,
      data: {
        valid: true,
        referrerName: referralCode.userFullName,
      },
    })
  } catch (error) {
    logger.error("Error in validateReferralCode", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to validate referral code",
    })
  }
}

// ============================================
// ADMIN ENDPOINTS
// ============================================

/**
 * GET /api/admin/referrals/all
 * Get all referrals (admin only)
 */
export async function getAllReferralsAdmin(req: Request, res: Response) {
  try {
    const userId = await getUserIdFromRequest(req)

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized",
      })
    }

    // Check if user is admin
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user?.isAdmin) {
      return res.status(403).json({
        success: false,
        error: "Unauthorized - Admin access required",
      })
    }

    // Get pagination params
    const page = parseInt(req.query.page as string) || 1
    const limit = parseInt(req.query.limit as string) || 25
    const status = req.query.status as string
    const referrerId = req.query.referrerId as string
    const startDate = req.query.startDate as string
    const endDate = req.query.endDate as string
    const tier = req.query.tier as string

    const offset = (page - 1) * limit

    // Parse date filters
    let startDateObj: Date | null = null
    let endDateObj: Date | null = null

    if (startDate) {
      // Parse YYYY-MM-DD format and create date at start of day
      // Parse components to avoid timezone issues
      const parts = startDate.split("-")
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10)
        const month = parseInt(parts[1], 10) - 1 // Month is 0-indexed
        const day = parseInt(parts[2], 10)
        if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
          startDateObj = new Date(year, month, day, 0, 0, 0, 0)
          if (isNaN(startDateObj.getTime())) {
            startDateObj = null
          }
        }
      }
    }

    if (endDate) {
      // Parse YYYY-MM-DD format and create date at end of day
      // Parse components to avoid timezone issues
      const parts = endDate.split("-")
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10)
        const month = parseInt(parts[1], 10) - 1 // Month is 0-indexed
        const day = parseInt(parts[2], 10)
        if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
          endDateObj = new Date(year, month, day, 23, 59, 59, 999)
          if (isNaN(endDateObj.getTime())) {
            endDateObj = null
          }
        }
      }
    }

    // Validate date range: start date should not be after end date
    if (startDateObj && endDateObj && startDateObj > endDateObj) {
      return res.status(400).json({
        success: false,
        error: "Start date cannot be after end date",
      })
    }

    // Build where clause with multiple filters
    const whereConditions: any[] = []

    if (status) {
      whereConditions.push(eq(referralsTable.status, status as any))
    }

    if (referrerId) {
      whereConditions.push(eq(referralsTable.referrerId, referrerId))
    }

    if (startDateObj) {
      // Use gte to filter referrals created at or after start date
      whereConditions.push(gte(referralsTable.createdAt, startDateObj))
      logger.info("Start date filter applied", {
        startDate,
        startDateObj: startDateObj.toISOString(),
        startDateObjLocal: startDateObj.toString(),
      })
    }

    if (endDateObj) {
      // Use lte to filter referrals created at or before end date
      whereConditions.push(lte(referralsTable.createdAt, endDateObj))
      logger.info("End date filter applied", {
        endDate,
        endDateObj: endDateObj.toISOString(),
        endDateObjLocal: endDateObj.toString(),
      })
    }

    // Handle tier filter - filter by tier_at_earning from activation rewards
    let referralIdsForTier: string[] | null = null
    if (tier && (tier === "tier_1" || tier === "tier_2" || tier === "tier_3")) {
      // Get all referral IDs that have activation rewards with the matching tier_at_earning
      // Activation rewards are those with reward_type='credit' and reward_amount > 0 (not verification rewards)
      const rewardsResult = await db
        .select({ referralId: referralRewardsTable.referralId })
        .from(referralRewardsTable)
        .where(
          and(
            eq(referralRewardsTable.tierAtEarning, tier as any),
            eq(referralRewardsTable.rewardType, "credit"),
            sql`${referralRewardsTable.rewardAmount}::numeric > 0`,
          ),
        )

      referralIdsForTier = rewardsResult
        .map((r) => r.referralId)
        .filter((id): id is string => Boolean(id))

      // If filtering by tier and no referrals match, return empty result
      if (referralIdsForTier.length === 0) {
        return res.status(200).json({
          success: true,
          data: [],
          pagination: {
            page,
            limit,
            total: 0,
            totalPages: 0,
          },
        })
      }
    }

    // Handle where clause: use and() for multiple conditions, single condition directly, or undefined
    let whereClause: any = undefined
    if (whereConditions.length === 1) {
      whereClause = whereConditions[0]
    } else if (whereConditions.length > 1) {
      whereClause = and(...whereConditions)
    }

    logger.info("Admin referrals filter", {
      status,
      referrerId,
      tier,
      startDate,
      endDate,
      referralIdsForTierCount: referralIdsForTier?.length || 0,
      whereConditionsCount: whereConditions.length,
      hasWhereClause: !!whereClause,
      queryParams: req.query,
    })

    // Get referrals with filters
    // Use function form for where clause to support multiple conditions
    const referrals = await db.query.referralsTable.findMany({
      where: (referrals, { eq, and: andFn, gte: gteFn, lte: lteFn, inArray: inArrayFn }) => {
        const conditions: any[] = []
        if (status) {
          conditions.push(eq(referrals.status, status as any))
        }
        if (referrerId) {
          conditions.push(eq(referrals.referrerId, referrerId))
        }
        if (referralIdsForTier && referralIdsForTier.length > 0) {
          // Filter by referrals that were activated at the selected tier
          conditions.push(inArrayFn(referrals.id, referralIdsForTier))
        }
        if (startDateObj) {
          // Use gte to filter referrals created at or after start date
          conditions.push(gteFn(referrals.createdAt, startDateObj))
        }
        if (endDateObj) {
          // Use lte to filter referrals created at or before end date
          conditions.push(lteFn(referrals.createdAt, endDateObj))
        }
        if (conditions.length === 0) {
          return undefined
        }
        return conditions.length === 1 ? conditions[0] : andFn(...conditions)
      },
      with: {
        referrer: true,
        referredUser: true,
        rewards: true,
      },
      limit,
      offset,
      orderBy: (referrals, { desc }) => [desc(referrals.createdAt)],
    })

    // Get total count with same filter
    // For tier filter, we need to use the same logic
    let totalWhereClause = whereClause
    if (tier && referralIdsForTier && referralIdsForTier.length > 0) {
      // Rebuild where clause for count query with tier filter
      const countConditions: any[] = []
      if (status) {
        countConditions.push(eq(referralsTable.status, status as any))
      }
      if (referrerId) {
        countConditions.push(eq(referralsTable.referrerId, referrerId))
      }
      if (startDateObj) {
        countConditions.push(gte(referralsTable.createdAt, startDateObj))
      }
      if (endDateObj) {
        countConditions.push(lte(referralsTable.createdAt, endDateObj))
      }
      if (referralIdsForTier.length > 0) {
        countConditions.push(inArray(referralsTable.id, referralIdsForTier))
      }
      totalWhereClause =
        countConditions.length === 0
          ? undefined
          : countConditions.length === 1
            ? countConditions[0]
            : and(...countConditions)
    }

    const totalResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(referralsTable)
      .where(totalWhereClause || sql`1=1`)
    const total = Number(totalResult[0]?.count || 0)

    return res.status(200).json({
      success: true,
      data: referrals,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    logger.error("Error in getAllReferralsAdmin", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to get referrals",
    })
  }
}

/**
 * PATCH /api/admin/referrals/:id
 * Update referral (admin only)
 * When status changes to verified/activated, uses updateReferralStatus to trigger reward creation
 */
export async function updateReferralAdmin(req: Request, res: Response) {
  try {
    const userId = await getUserIdFromRequest(req)

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized",
      })
    }

    const referralId = req.params.id
    const { status, notes, adminOverride } = req.body || {}

    // Check if user is admin
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user?.isAdmin) {
      return res.status(403).json({
        success: false,
        error: "Unauthorized - Admin access required",
      })
    }

    // Get current referral to check status change
    const currentReferral = await db.query.referralsTable.findFirst({
      where: eq(referralsTable.id, referralId),
    })

    if (!currentReferral) {
      return res.status(404).json({
        success: false,
        error: "Referral not found",
      })
    }

    const updateData: any = {}

    // Handle status changes - use updateReferralStatus for verified/activated to trigger rewards
    if (status && (status === "verified" || status === "activated")) {
      // Always use updateReferralStatus for verified/activated to ensure rewards are created
      // This works even if status is already at that level (it will ensure rewards exist)
      if (!currentReferral.referredUserId) {
        return res.status(400).json({
          success: false,
          error: "Cannot update status: referred user ID is missing",
        })
      }

      // Use updateReferralStatus which handles reward creation
      // This will create rewards even if status is already activated
      const statusUpdateResult = await updateReferralStatus(
        currentReferral.referredUserId,
        status as "verified" | "activated",
      )

      if (!statusUpdateResult.success) {
        logger.warn(`Failed to update referral status via updateReferralStatus`, {
          referralId,
          status,
          error: statusUpdateResult.error,
        })
        // Continue with direct update as fallback, but still try to create rewards
      } else {
        // Status updated successfully via updateReferralStatus, now update other fields if needed
        if (notes !== undefined || adminOverride !== undefined) {
          const additionalUpdateData: any = {}
          if (notes !== undefined) {
            additionalUpdateData.notes = notes
          }
          if (adminOverride !== undefined) {
            additionalUpdateData.adminOverride = adminOverride
          }

          if (Object.keys(additionalUpdateData).length > 0) {
            await db
              .update(referralsTable)
              .set(additionalUpdateData)
              .where(eq(referralsTable.id, referralId))
          }
        }

        // Fetch updated referral
        const updatedReferral = await db.query.referralsTable.findFirst({
          where: eq(referralsTable.id, referralId),
        })

        logger.info(`Admin updated referral ${referralId} via updateReferralStatus`, {
          userId,
          status,
          notes: notes !== undefined,
          adminOverride: adminOverride !== undefined,
        })

        return res.status(200).json({
          success: true,
          data: updatedReferral,
        })
      }
    }

    // Handle other status changes (e.g., signup) or if updateReferralStatus failed
    if (status && status !== currentReferral.status) {
      // For other status changes or fallback, update directly
      updateData.status = status

      if (status === "verified" && !currentReferral.verifiedAt) {
        updateData.verifiedAt = new Date()
      } else if (status === "activated" && !currentReferral.activatedAt) {
        updateData.activatedAt = new Date()
      }
    } else if (status) {
      // Status unchanged, but still update other fields
      updateData.status = status
    }

    // Update notes and adminOverride
    if (notes !== undefined) {
      updateData.notes = notes
    }

    if (adminOverride !== undefined) {
      updateData.adminOverride = adminOverride
    }

    // Only update if there's something to update
    if (Object.keys(updateData).length === 0) {
      return res.status(200).json({
        success: true,
        data: currentReferral,
      })
    }

    const [updatedReferral] = await db
      .update(referralsTable)
      .set(updateData)
      .where(eq(referralsTable.id, referralId))
      .returning()

    // If status was changed to activated, always ensure rewards are created
    // This is a fallback in case updateReferralStatus wasn't called
    if (status === "activated" && currentReferral.referrerId) {
      // Directly create reward for this specific referral if it doesn't exist
      try {
        // Import the internal function - we'll need to make it accessible or call ensureRewardsForActivatedReferrals
        await ensureRewardsForActivatedReferrals(currentReferral.referrerId).catch((error) => {
          logger.error("Error ensuring rewards after admin status update", {
            error: error instanceof Error ? error.message : String(error),
            referralId,
            referrerId: currentReferral.referrerId,
          })
        })
      } catch (error) {
        logger.error("Error ensuring rewards after admin status update", {
          error: error instanceof Error ? error.message : String(error),
          referralId,
          referrerId: currentReferral.referrerId,
        })
      }
    }

    logger.info(`Admin updated referral ${referralId}`, { userId, updateData })

    return res.status(200).json({
      success: true,
      data: updatedReferral,
    })
  } catch (error) {
    logger.error("Error in updateReferralAdmin", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    return res.status(500).json({
      success: false,
      error: "Failed to update referral",
    })
  }
}

/**
 * PATCH /api/admin/referrals/rewards/:id
 * Update reward status (admin only)
 */
export async function updateRewardAdmin(req: Request, res: Response) {
  try {
    const userId = await getUserIdFromRequest(req)

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized",
      })
    }

    const rewardId = req.params.id
    const { status, paymentMethod, paymentReference } = req.body || {}

    // Check if user is admin
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user?.isAdmin) {
      return res.status(403).json({
        success: false,
        error: "Unauthorized - Admin access required",
      })
    }

    const updateData: any = {}

    if (status) {
      // Only allow "earned" and "pending" statuses
      if (status !== "earned" && status !== "pending") {
        return res.status(400).json({
          success: false,
          error: "Invalid status. Only 'earned' and 'pending' are allowed.",
        })
      }

      updateData.status = status
    }

    if (paymentMethod) {
      updateData.paymentMethod = paymentMethod
    }

    if (paymentReference) {
      updateData.paymentReference = paymentReference
    }

    const [updatedReward] = await db
      .update(referralRewardsTable)
      .set(updateData)
      .where(eq(referralRewardsTable.id, rewardId))
      .returning()

    logger.info(`Admin updated reward ${rewardId}`, { userId, updateData })

    return res.status(200).json({
      success: true,
      data: updatedReward,
    })
  } catch (error) {
    logger.error("Error in updateRewardAdmin", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to update reward",
    })
  }
}

/**
 * GET /api/admin/referrals/export
 * Export referrals as CSV (admin only)
 */
export async function exportReferralsAdmin(req: Request, res: Response) {
  try {
    const userId = await getUserIdFromRequest(req)

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized",
      })
    }

    // Check if user is admin
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user?.isAdmin) {
      return res.status(403).json({
        success: false,
        error: "Unauthorized - Admin access required",
      })
    }

    // Get all referrals with referrer data using join
    const referralsWithReferrer = await db
      .select({
        // Referral fields
        id: referralsTable.id,
        status: referralsTable.status,
        signupAt: referralsTable.signupAt,
        verifiedAt: referralsTable.verifiedAt,
        activatedAt: referralsTable.activatedAt,
        referredName: referralsTable.referredName,
        referredEmail: referralsTable.referredEmail,
        notes: referralsTable.notes,
        createdAt: referralsTable.createdAt,
        referrerId: referralsTable.referrerId,
        referredUserId: referralsTable.referredUserId,
        // Referrer fields
        referrerFullName: usersTable.fullName,
        referrerEmail: usersTable.email,
      })
      .from(referralsTable)
      .innerJoin(usersTable, eq(referralsTable.referrerId, usersTable.id))
      .orderBy(desc(referralsTable.createdAt))

    // Get referred user data for referrals that have a referredUserId
    const referredUserIds = referralsWithReferrer
      .map((r) => r.referredUserId)
      .filter((id): id is string => id !== null)

    const referredUsers =
      referredUserIds.length > 0
        ? await db
            .select({
              id: usersTable.id,
              fullName: usersTable.fullName,
              email: usersTable.email,
            })
            .from(usersTable)
            .where(inArray(usersTable.id, referredUserIds))
        : []

    // Create a map of referred users by ID
    const referredUsersMap = new Map(referredUsers.map((u) => [u.id, u]))

    // Get all rewards grouped by referral ID
    const allRewards = await db
      .select({
        referralId: referralRewardsTable.referralId,
        rewardAmount: referralRewardsTable.rewardAmount,
      })
      .from(referralRewardsTable)

    // Group rewards by referral ID
    const rewardsByReferralId = allRewards.reduce(
      (acc, reward) => {
        if (!acc[reward.referralId]) {
          acc[reward.referralId] = []
        }
        acc[reward.referralId].push(reward)
        return acc
      },
      {} as Record<string, typeof allRewards>,
    )

    // Map to the expected structure
    const referrals = referralsWithReferrer.map((r) => {
      const referrer = {
        id: r.referrerId,
        fullName: r.referrerFullName,
        email: r.referrerEmail,
      }

      const referredUser = r.referredUserId ? referredUsersMap.get(r.referredUserId) || null : null

      return {
        id: r.id,
        status: r.status,
        signupAt: r.signupAt,
        verifiedAt: r.verifiedAt,
        activatedAt: r.activatedAt,
        referredName: r.referredName,
        referredEmail: r.referredEmail,
        notes: r.notes,
        referrer,
        referredUser,
        rewards: rewardsByReferralId[r.id] || [],
      }
    })

    // Build CSV
    const headers = [
      "Referral ID",
      "Referrer Name",
      "Referrer Email",
      "Referred Name",
      "Referred Email",
      "Status",
      "Signup Date",
      "Verified Date",
      "Activated Date",
      "Total Rewards",
      "Notes",
    ]

    const rows = referrals.map((r) => [
      r.id,
      r.referrer.fullName,
      r.referrer.email,
      r.referredUser?.fullName || r.referredName || "",
      r.referredUser?.email || r.referredEmail || "",
      r.status,
      r.signupAt?.toISOString() || "",
      r.verifiedAt?.toISOString() || "",
      r.activatedAt?.toISOString() || "",
      r.rewards.reduce((sum, reward) => sum + Number(reward.rewardAmount || 0), 0).toFixed(2),
      r.notes || "",
    ])

    const csv = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n")

    res.setHeader("Content-Type", "text/csv")
    res.setHeader("Content-Disposition", "attachment; filename=referrals-export.csv")

    return res.status(200).send(csv)
  } catch (error) {
    logger.error("Error in exportReferralsAdmin", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to export referrals",
    })
  }
}

/**
 * POST /api/admin/referrals/trigger-activation/:userId
 * Manually trigger activation check for a referral (admin only)
 */
export async function triggerActivationCheckAdmin(req: Request, res: Response) {
  try {
    const userId = await getUserIdFromRequest(req)

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized",
      })
    }

    // Check if user is admin
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user?.isAdmin) {
      return res.status(403).json({
        success: false,
        error: "Unauthorized - Admin access required",
      })
    }

    const referredUserId = req.params.userId

    if (!referredUserId) {
      return res.status(400).json({
        success: false,
        error: "User ID is required",
      })
    }

    const result = await triggerActivationCheck(referredUserId)

    return res.status(200).json(result)
  } catch (error) {
    logger.error("Error in triggerActivationCheckAdmin", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to trigger activation check",
    })
  }
}

/**
 * POST /api/admin/referrals/sync-rewards/:referrerId
 * Sync/create missing rewards for activated referrals (admin only)
 */
export async function syncRewardsAdmin(req: Request, res: Response) {
  try {
    const userId = await getUserIdFromRequest(req)

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized",
      })
    }

    // Check if user is admin
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user?.isAdmin) {
      return res.status(403).json({
        success: false,
        error: "Unauthorized - Admin access required",
      })
    }

    const referrerIdParam = req.params.referrerId || req.query.referrerId

    if (!referrerIdParam || typeof referrerIdParam !== "string") {
      return res.status(400).json({
        success: false,
        error: "Referrer ID is required",
      })
    }

    const referrerId = referrerIdParam

    // Get diagnostic info before sync
    const activatedReferrals = await db.query.referralsTable.findMany({
      where: and(eq(referralsTable.referrerId, referrerId), eq(referralsTable.status, "activated")),
      with: {
        rewards: true,
      },
    })

    const existingRewards = await db.query.referralRewardsTable.findMany({
      where: eq(referralRewardsTable.referrerId, referrerId),
    })

    const tierConfigs = await db.query.referralTierConfigTable.findMany({
      where: eq(referralTierConfigTable.isActive, true),
    })

    const result = await ensureRewardsForActivatedReferrals(referrerId)

    // Get rewards after sync
    const rewardsAfterSync = await db.query.referralRewardsTable.findMany({
      where: eq(referralRewardsTable.referrerId, referrerId),
    })

    return res.status(200).json({
      success: true,
      data: {
        ...result,
        diagnostic: {
          activatedReferralsCount: activatedReferrals.length,
          activatedReferrals: activatedReferrals.map((r) => ({
            id: r.id,
            status: r.status,
            rewardsCount: r.rewards.length,
            rewards: r.rewards.map((rw) => ({
              id: rw.id,
              status: rw.status,
              amount: rw.rewardAmount,
              description: rw.rewardDescription,
            })),
          })),
          tierConfigs: tierConfigs.map((tc) => ({
            tier: tc.tier,
            isActive: tc.isActive,
            activationRewardAmount: tc.activationRewardAmount,
            activationRewardType: tc.activationRewardType,
          })),
          rewardsBeforeSync: existingRewards.length,
          rewardsAfterSync: rewardsAfterSync.length,
          earnedRewards: rewardsAfterSync.filter((r) => r.status === "earned").length,
          totalEarnedAmount: rewardsAfterSync
            .filter((r) => r.status === "earned")
            .reduce((sum, r) => sum + Number(r.rewardAmount || 0), 0),
        },
      },
      message: `Created ${result.created} rewards, skipped ${result.skipped} existing rewards`,
    })
  } catch (error) {
    logger.error("Error in syncRewardsAdmin", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    return res.status(500).json({
      success: false,
      error: "Failed to sync rewards",
    })
  }
}
