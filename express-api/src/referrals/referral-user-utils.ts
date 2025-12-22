import { agencyUserRolesTable, and, db, eq, referralCodesTable, usersTable } from "@squib/db"
import logger from "@squib/logger"
import {
  getReferralCodeSchema,
  getReferralDiscountSchema,
  getReferralsListSchema,
  getReferralStatsSchema,
  getTiersSchema,
  trackReferralSchema,
  validateReferralCodeSchema,
} from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import z from "zod"
import {
  getOrCreateReferralCode,
  getReferralDiscount,
  getReferralStats,
  getTierConfigs,
  getUserReferrals,
  trackReferralSignup,
} from "./referral-service"

/**
 * Get user's agency role info for referrals
 */
export async function getUserAgencyRoleForReferrals(
  input: Record<string, never>,
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in",
    })
  }

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, ctx.userId),
  })

  if (!user) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "User not found",
    })
  }

  // Non-agency users have full access
  if (!user.agencyId) {
    return {
      isAgencyUser: false,
      role: null,
      canAccess: true,
      isViewOnly: false,
    }
  }

  // Get agency role
  const userRole = await db.query.agencyUserRolesTable.findFirst({
    where: and(
      eq(agencyUserRolesTable.userId, ctx.userId),
      eq(agencyUserRolesTable.agencyId, user.agencyId),
    ),
  })

  if (!userRole) {
    return {
      isAgencyUser: true,
      role: null,
      canAccess: false,
      isViewOnly: false,
    }
  }

  const canAccess = ["owner", "admin", "member"].includes(userRole.role)
  const isViewOnly = userRole.role === "viewer"

  return {
    isAgencyUser: true,
    role: userRole.role,
    canAccess,
    isViewOnly,
  }
}

/**
 * Validate that a user has at least viewer role in their agency (can read data)
 * Returns true if user is not in an agency OR has any agency role
 * Returns false if user is in an agency but has no role
 */
async function validateAgencyViewerAccess(userId: string): Promise<boolean> {
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userId),
  })

  if (!user) {
    return false
  }

  // Non-agency users have full access
  if (!user.agencyId) {
    return true
  }

  // Agency users must have at least viewer role
  const userRole = await db.query.agencyUserRolesTable.findFirst({
    where: and(
      eq(agencyUserRolesTable.userId, userId),
      eq(agencyUserRolesTable.agencyId, user.agencyId),
    ),
  })

  if (!userRole) {
    return false
  }

  // Allow all roles (owner, admin, member, viewer) for read access
  return ["owner", "admin", "member", "viewer"].includes(userRole.role)
}

/**
 * Validate that a user has at least member role in their agency (can modify data)
 * Returns true if user is not in an agency (non-agency users can always access)
 * Returns false if user is in an agency but doesn't have member role or higher
 */
async function validateAgencyMemberAccess(userId: string): Promise<boolean> {
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userId),
  })

  if (!user) {
    return false
  }

  // Non-agency users have full access
  if (!user.agencyId) {
    return true
  }

  // Agency users must have member role or higher
  const userRole = await db.query.agencyUserRolesTable.findFirst({
    where: and(
      eq(agencyUserRolesTable.userId, userId),
      eq(agencyUserRolesTable.agencyId, user.agencyId),
    ),
  })

  if (!userRole) {
    return false
  }

  // Allow owner, admin, member - deny viewer
  return ["owner", "admin", "member"].includes(userRole.role)
}

/**
 * Get or create referral code for authenticated user
 * Viewers can see existing codes but cannot create new ones
 */
export async function getReferralCode(
  input: z.infer<typeof getReferralCodeSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to get your referral code",
    })
  }

  // Validate agency viewer access (read-only)
  const hasAccess = await validateAgencyViewerAccess(ctx.userId)
  if (!hasAccess) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have access to view referrals",
    })
  }

  try {
    const code = await getOrCreateReferralCode(ctx.userId)
    return { code }
  } catch (error) {
    logger.error("Error in getReferralCode", {
      error: error instanceof Error ? error.message : String(error),
      userId: ctx.userId,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to get referral code",
    })
  }
}

/**
 * Get referral statistics for authenticated user
 * Viewers can see stats in read-only mode
 */
export async function getReferralStatsHandler(
  input: z.infer<typeof getReferralStatsSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to get referral stats",
    })
  }

  // Validate agency viewer access (read-only)
  const hasAccess = await validateAgencyViewerAccess(ctx.userId)
  if (!hasAccess) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have access to view referrals",
    })
  }

  try {
    const stats = await getReferralStats(ctx.userId)
    return stats
  } catch (error) {
    logger.error("Error in getReferralStatsHandler", {
      error: error instanceof Error ? error.message : String(error),
      userId: ctx.userId,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to get referral stats",
    })
  }
}

/**
 * Get list of referrals for authenticated user
 * Viewers can see the list in read-only mode
 */
export async function getReferralsList(
  input: z.infer<typeof getReferralsListSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to get referrals list",
    })
  }

  // Validate agency viewer access (read-only)
  const hasAccess = await validateAgencyViewerAccess(ctx.userId)
  if (!hasAccess) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have access to view referrals",
    })
  }

  try {
    const referrals = await getUserReferrals(ctx.userId)
    return referrals
  } catch (error) {
    logger.error("Error in getReferralsList", {
      error: error instanceof Error ? error.message : String(error),
      userId: ctx.userId,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to get referrals list",
    })
  }
}

/**
 * Get tier configurations
 */
export async function getTiers(input: z.infer<typeof getTiersSchema>, ctx: TRPCContext) {
  try {
    const tiers = await getTierConfigs()
    return tiers
  } catch (error) {
    logger.error("Error in getTiers", {
      error: error instanceof Error ? error.message : String(error),
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to get tier configurations",
    })
  }
}

/**
 * Get referral discount for current user (if they were referred)
 */
export async function getReferralDiscountHandler(
  input: z.infer<typeof getReferralDiscountSchema>,
  ctx: TRPCContext,
) {
  const userId = input.userId || ctx.userId

  if (!userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "User ID is required",
    })
  }

  try {
    const discount = await getReferralDiscount(userId)
    return { discount }
  } catch (error) {
    logger.error("Error in getReferralDiscountHandler", {
      error: error instanceof Error ? error.message : String(error),
      userId,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to get referral discount",
    })
  }
}

/**
 * Track a new referral (called during signup)
 */
export async function trackReferral(input: z.infer<typeof trackReferralSchema>, ctx: TRPCContext) {
  const { referralCode, referredEmail, referredName, referredUserId } = input

  logger.info("Track referral request received", {
    referralCode,
    referredEmail,
    referredName,
    referredUserId,
  })

  try {
    const result = await trackReferralSignup(
      referralCode,
      referredEmail,
      referredName,
      referredUserId,
    )

    if (!result.success) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: result.error || "Failed to track referral",
      })
    }

    logger.info("Referral tracked successfully", {
      referralId: result.referralId,
      referralCode,
      referredEmail,
    })

    return { referralId: result.referralId }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }
    logger.error("Error in trackReferral", {
      error: error instanceof Error ? error.message : String(error),
      referralCode,
      referredEmail,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to track referral",
    })
  }
}

/**
 * Validate a referral code (public endpoint)
 */
export async function validateReferralCode(
  input: z.infer<typeof validateReferralCodeSchema>,
  ctx: TRPCContext,
) {
  const { code } = input

  try {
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
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Invalid or inactive referral code",
      })
    }

    return {
      valid: true,
      referrerName: referralCode.userFullName,
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }
    logger.error("Error in validateReferralCode", {
      error: error instanceof Error ? error.message : String(error),
      code,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to validate referral code",
    })
  }
}
