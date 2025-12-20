import {
  and,
  db,
  eq,
  inArray,
  referralRewardsTable,
  referralsTable,
  referralTierConfigTable,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import {
  exportReferralsAdminSchema,
  syncRewardsAdminSchema,
  triggerActivationCheckAdminSchema,
} from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { desc } from "drizzle-orm"
import z from "zod"
import { ensureRewardsForActivatedReferrals } from "./referral-service"
import { triggerActivationCheck } from "./referral-tracking"

/**
 * Export referrals as CSV (admin only)
 */
export async function exportReferralsAdmin(
  input: z.infer<typeof exportReferralsAdminSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId || !ctx.isAdmin) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Admin access required",
    })
  }

  try {
    const referralsWithReferrer = await db
      .select({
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
        referrerFullName: usersTable.fullName,
        referrerEmail: usersTable.email,
      })
      .from(referralsTable)
      .innerJoin(usersTable, eq(referralsTable.referrerId, usersTable.id))
      .orderBy(desc(referralsTable.createdAt))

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

    const referredUsersMap = new Map(referredUsers.map((u) => [u.id, u]))

    const allRewards = await db
      .select({
        referralId: referralRewardsTable.referralId,
        rewardAmount: referralRewardsTable.rewardAmount,
      })
      .from(referralRewardsTable)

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

    return { csv }
  } catch (error) {
    logger.error("Error in exportReferralsAdmin", {
      error: error instanceof Error ? error.message : String(error),
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to export referrals",
    })
  }
}

/**
 * Manually trigger activation check for a referral (admin only)
 */
export async function triggerActivationCheckAdmin(
  input: z.infer<typeof triggerActivationCheckAdminSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId || !ctx.isAdmin) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Admin access required",
    })
  }

  const { userId } = input

  try {
    const result = await triggerActivationCheck(userId)
    return result
  } catch (error) {
    logger.error("Error in triggerActivationCheckAdmin", {
      error: error instanceof Error ? error.message : String(error),
      userId,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to trigger activation check",
    })
  }
}

/**
 * Sync/create missing rewards for activated referrals (admin only)
 */
export async function syncRewardsAdmin(
  input: z.infer<typeof syncRewardsAdminSchema>,
  ctx: TRPCContext,
) {
  if (!ctx.userId || !ctx.isAdmin) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Admin access required",
    })
  }

  const { referrerId } = input

  try {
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

    const rewardsAfterSync = await db.query.referralRewardsTable.findMany({
      where: eq(referralRewardsTable.referrerId, referrerId),
    })

    return {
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
    }
  } catch (error) {
    logger.error("Error in syncRewardsAdmin", {
      error: error instanceof Error ? error.message : String(error),
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to sync rewards",
    })
  }
}
