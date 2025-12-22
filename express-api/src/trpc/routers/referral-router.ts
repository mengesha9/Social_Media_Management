import {
  exportReferralsAdminSchema,
  getAllReferralsAdminSchema,
  getReferralCodeSchema,
  getReferralDiscountSchema,
  getReferralsListSchema,
  getReferralStatsSchema,
  getTiersSchema,
  syncRewardsAdminSchema,
  trackAgentCreatedMilestoneSchema,
  trackOnboardingCompletedMilestoneSchema,
  trackReferralSchema,
  trackVerifiedMilestoneSchema,
  triggerActivationCheckAdminSchema,
  updateReferralAdminSchema,
  updateRewardAdminSchema,
  validateReferralCodeSchema,
} from "@squib/schemas"
import { adminProcedure, protectedProcedure, publicProcedure, router } from "@squib/trpc"
import {
  exportReferralsAdmin,
  syncRewardsAdmin,
  triggerActivationCheckAdmin,
} from "../../referrals/referral-admin-export-utils"
import {
  getAllReferralsAdmin,
  updateReferralAdmin,
  updateRewardAdmin,
} from "../../referrals/referral-admin-utils"
import {
  trackAgentCreatedMilestone,
  trackOnboardingCompletedMilestone,
  trackVerifiedMilestone,
} from "../../referrals/referral-milestone-utils"
import {
  getReferralCode,
  getReferralDiscountHandler,
  getReferralsList,
  getReferralStatsHandler,
  getTiers,
  getUserAgencyRoleForReferrals,
  trackReferral,
  validateReferralCode,
} from "../../referrals/referral-user-utils"

export const referralRouter = router({
  // Public/User endpoints
  getUserAgencyRole: protectedProcedure.query(async ({ ctx }) => {
    return await getUserAgencyRoleForReferrals({}, ctx)
  }),

  getReferralCode: protectedProcedure.input(getReferralCodeSchema).query(async ({ ctx, input }) => {
    return await getReferralCode(input, ctx)
  }),

  getReferralStats: protectedProcedure
    .input(getReferralStatsSchema)
    .query(async ({ ctx, input }) => {
      return await getReferralStatsHandler(input, ctx)
    }),

  getReferralsList: protectedProcedure
    .input(getReferralsListSchema)
    .query(async ({ ctx, input }) => {
      return await getReferralsList(input, ctx)
    }),

  getTiers: publicProcedure.input(getTiersSchema).query(async ({ ctx, input }) => {
    return await getTiers(input, ctx)
  }),

  getReferralDiscount: protectedProcedure
    .input(getReferralDiscountSchema)
    .query(async ({ ctx, input }) => {
      return await getReferralDiscountHandler(input, ctx)
    }),

  trackReferral: publicProcedure.input(trackReferralSchema).mutation(async ({ ctx, input }) => {
    return await trackReferral(input, ctx)
  }),

  validateReferralCode: publicProcedure
    .input(validateReferralCodeSchema)
    .mutation(async ({ ctx, input }) => {
      return await validateReferralCode(input, ctx)
    }),

  // Milestone tracking endpoints
  trackVerifiedMilestone: publicProcedure
    .input(trackVerifiedMilestoneSchema)
    .mutation(async ({ ctx, input }) => {
      return await trackVerifiedMilestone(input, ctx)
    }),

  trackAgentCreatedMilestone: publicProcedure
    .input(trackAgentCreatedMilestoneSchema)
    .mutation(async ({ ctx, input }) => {
      return await trackAgentCreatedMilestone(input, ctx)
    }),

  trackOnboardingCompletedMilestone: publicProcedure
    .input(trackOnboardingCompletedMilestoneSchema)
    .mutation(async ({ ctx, input }) => {
      return await trackOnboardingCompletedMilestone(input, ctx)
    }),

  // Admin endpoints
  getAllReferralsAdmin: adminProcedure
    .input(getAllReferralsAdminSchema)
    .query(async ({ ctx, input }) => {
      return await getAllReferralsAdmin(input, ctx)
    }),

  exportReferralsAdmin: adminProcedure
    .input(exportReferralsAdminSchema)
    .query(async ({ ctx, input }) => {
      return await exportReferralsAdmin(input, ctx)
    }),

  updateReferralAdmin: adminProcedure
    .input(updateReferralAdminSchema)
    .mutation(async ({ ctx, input }) => {
      return await updateReferralAdmin(input, ctx)
    }),

  updateRewardAdmin: adminProcedure
    .input(updateRewardAdminSchema)
    .mutation(async ({ ctx, input }) => {
      return await updateRewardAdmin(input, ctx)
    }),

  triggerActivationCheckAdmin: adminProcedure
    .input(triggerActivationCheckAdminSchema)
    .mutation(async ({ ctx, input }) => {
      return await triggerActivationCheckAdmin(input, ctx)
    }),

  syncRewardsAdmin: adminProcedure
    .input(syncRewardsAdminSchema)
    .mutation(async ({ ctx, input }) => {
      return await syncRewardsAdmin(input, ctx)
    }),
})
