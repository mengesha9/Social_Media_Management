import {
  and,
  db,
  eq,
  gte,
  inArray,
  lte,
  referralRewardsTable,
  referralsTable,
  sql,
} from "@squib/db"
import logger from "@squib/logger"
import {
  getAllReferralsAdminSchema,
  updateReferralAdminSchema,
  updateRewardAdminSchema,
} from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import z from "zod"
import { ensureRewardsForActivatedReferrals, updateReferralStatus } from "./referral-service"

/**
 * Get all referrals (admin only)
 */
export async function getAllReferralsAdmin(
  input: z.infer<typeof getAllReferralsAdminSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId || !ctx.isAdmin) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Admin access required",
    })
  }

  try {
    const { page = 1, limit = 25, status, referrerId, startDate, endDate, tier } = input
    const offset = (page - 1) * limit

    // Parse date filters
    let startDateObj: Date | null = null
    let endDateObj: Date | null = null

    if (startDate) {
      const parts = startDate.split("-")
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10)
        const month = parseInt(parts[1], 10) - 1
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
      const parts = endDate.split("-")
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10)
        const month = parseInt(parts[1], 10) - 1
        const day = parseInt(parts[2], 10)
        if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
          endDateObj = new Date(year, month, day, 23, 59, 59, 999)
          if (isNaN(endDateObj.getTime())) {
            endDateObj = null
          }
        }
      }
    }

    if (startDateObj && endDateObj && startDateObj > endDateObj) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Start date cannot be after end date",
      })
    }

    // Handle tier filter
    let referralIdsForTier: string[] | null = null
    if (tier && (tier === "tier_1" || tier === "tier_2" || tier === "tier_3")) {
      const rewardsResult = await db
        .select({ referralId: referralRewardsTable.referralId })
        .from(referralRewardsTable)
        .where(
          and(
            eq(referralRewardsTable.tierAtEarning, tier),
            eq(referralRewardsTable.rewardType, "credit"),
            sql`${referralRewardsTable.rewardAmount}::numeric > 0`,
          ),
        )

      referralIdsForTier = rewardsResult
        .map((r) => r.referralId)
        .filter((id): id is string => Boolean(id))

      if (referralIdsForTier.length === 0) {
        return {
          data: [],
          pagination: {
            page,
            limit,
            total: 0,
            totalPages: 0,
          },
        }
      }
    }

    // Get referrals with filters
    const referrals = await db.query.referralsTable.findMany({
      where: (referrals, { eq: eqFn, and: andFn, gte: gteFn, lte: lteFn, inArray: inArrayFn }) => {
        const conditions: any[] = []
        if (status) {
          conditions.push(eqFn(referrals.status, status as any))
        }
        if (referrerId) {
          conditions.push(eqFn(referrals.referrerId, referrerId))
        }
        if (referralIdsForTier && referralIdsForTier.length > 0) {
          conditions.push(inArrayFn(referrals.id, referralIdsForTier))
        }
        if (startDateObj) {
          conditions.push(gteFn(referrals.createdAt, startDateObj))
        }
        if (endDateObj) {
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

    // Get total count
    const whereConditions: any[] = []
    if (status) {
      whereConditions.push(eq(referralsTable.status, status as any))
    }
    if (referrerId) {
      whereConditions.push(eq(referralsTable.referrerId, referrerId))
    }
    if (startDateObj) {
      whereConditions.push(gte(referralsTable.createdAt, startDateObj))
    }
    if (endDateObj) {
      whereConditions.push(lte(referralsTable.createdAt, endDateObj))
    }
    if (referralIdsForTier && referralIdsForTier.length > 0) {
      whereConditions.push(inArray(referralsTable.id, referralIdsForTier))
    }

    const totalWhereClause =
      whereConditions.length === 0
        ? undefined
        : whereConditions.length === 1
          ? whereConditions[0]
          : and(...whereConditions)

    const totalResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(referralsTable)
      .where(totalWhereClause || sql`1=1`)
    const total = Number(totalResult[0]?.count || 0)

    return {
      data: referrals,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }
    logger.error("Error in getAllReferralsAdmin", {
      error: error instanceof Error ? error.message : String(error),
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to get referrals",
    })
  }
}

/**
 * Update referral (admin only)
 */
export async function updateReferralAdmin(
  input: z.infer<typeof updateReferralAdminSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId || !ctx.isAdmin) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Admin access required",
    })
  }

  const { id, status, notes, adminOverride } = input

  try {
    const currentReferral = await db.query.referralsTable.findFirst({
      where: eq(referralsTable.id, id),
    })

    if (!currentReferral) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Referral not found",
      })
    }

    // Handle status changes - use updateReferralStatus for verified/activated
    if (status && (status === "verified" || status === "activated")) {
      if (!currentReferral.referredUserId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot update status: referred user ID is missing",
        })
      }

      const statusUpdateResult = await updateReferralStatus(
        currentReferral.referredUserId,
        status as "verified" | "activated",
      )

      if (!statusUpdateResult.success) {
        logger.warn(`Failed to update referral status via updateReferralStatus`, {
          referralId: id,
          status,
          error: statusUpdateResult.error,
        })
      }

      // Update other fields if needed
      if (notes !== undefined || adminOverride !== undefined) {
        const additionalUpdateData: any = {}
        if (notes !== undefined) {
          additionalUpdateData.notes = notes
        }
        if (adminOverride !== undefined) {
          additionalUpdateData.adminOverride = adminOverride
        }

        if (Object.keys(additionalUpdateData).length > 0) {
          await db.update(referralsTable).set(additionalUpdateData).where(eq(referralsTable.id, id))
        }
      }

      const updatedReferral = await db.query.referralsTable.findFirst({
        where: eq(referralsTable.id, id),
      })

      return updatedReferral
    }

    // Handle other updates
    const updateData: any = {}
    if (status && status !== currentReferral.status) {
      updateData.status = status
      if (status === "verified" && !currentReferral.verifiedAt) {
        updateData.verifiedAt = new Date()
      } else if (status === "activated" && !currentReferral.activatedAt) {
        updateData.activatedAt = new Date()
      }
    }
    if (notes !== undefined) {
      updateData.notes = notes
    }
    if (adminOverride !== undefined) {
      updateData.adminOverride = adminOverride
    }

    if (Object.keys(updateData).length === 0) {
      return currentReferral
    }

    const [updatedReferral] = await db
      .update(referralsTable)
      .set(updateData)
      .where(eq(referralsTable.id, id))
      .returning()

    // Ensure rewards exist if status changed to activated
    if (status === "activated" && currentReferral.referrerId) {
      await ensureRewardsForActivatedReferrals(currentReferral.referrerId).catch((error) => {
        logger.error("Error ensuring rewards after admin status update", {
          error: error instanceof Error ? error.message : String(error),
          referralId: id,
          referrerId: currentReferral.referrerId,
        })
      })
    }

    return updatedReferral
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }
    logger.error("Error in updateReferralAdmin", {
      error: error instanceof Error ? error.message : String(error),
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to update referral",
    })
  }
}

/**
 * Update reward status (admin only)
 */
export async function updateRewardAdmin(
  input: z.infer<typeof updateRewardAdminSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId || !ctx.isAdmin) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Admin access required",
    })
  }

  const { id, status, paymentMethod, paymentReference } = input

  try {
    if (status && status !== "earned" && status !== "pending") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Invalid status. Only 'earned' and 'pending' are allowed.",
      })
    }

    const updateData: any = {}
    if (status) {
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
      .where(eq(referralRewardsTable.id, id))
      .returning()

    return updatedReward
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }
    logger.error("Error in updateRewardAdmin", {
      error: error instanceof Error ? error.message : String(error),
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to update reward",
    })
  }
}
