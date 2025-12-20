import { referralStatusEnum, referralTierEnum, rewardStatusEnum } from "@squib/db"
import { z } from "zod"

export const getReferralCodeSchema = z.object({})

export const getReferralStatsSchema = z.object({})

export const getReferralsListSchema = z.object({})

export const getTiersSchema = z.object({})

export const getReferralDiscountSchema = z.object({
  userId: z.string().optional(),
})

export const trackReferralSchema = z.object({
  referralCode: z.string(),
  referredEmail: z.string().email(),
  referredName: z.string(),
  referredUserId: z.string().optional(),
})

export const validateReferralCodeSchema = z.object({
  code: z.string(),
})

export const trackVerifiedMilestoneSchema = z.object({
  userId: z.string(),
})

export const trackAgentCreatedMilestoneSchema = z.object({
  userId: z.string(),
})

export const trackOnboardingCompletedMilestoneSchema = z.object({
  userId: z.string(),
})

// Admin schemas
export const getAllReferralsAdminSchema = z.object({
  page: z.number().min(1).optional().default(1),
  limit: z.number().min(1).max(100).optional().default(25),
  status: z.enum(referralStatusEnum.enumValues as [string, ...string[]]).optional(),
  referrerId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  tier: z.enum(referralTierEnum.enumValues as [string, ...string[]]).optional(),
})

export const updateReferralAdminSchema = z.object({
  id: z.string(),
  status: z.enum(referralStatusEnum.enumValues as [string, ...string[]]).optional(),
  notes: z.string().optional(),
  adminOverride: z.boolean().optional(),
})

export const updateRewardAdminSchema = z.object({
  id: z.string(),
  status: z.enum(rewardStatusEnum.enumValues as [string, ...string[]]).optional(),
  paymentMethod: z.string().optional(),
  paymentReference: z.string().optional(),
})

export const exportReferralsAdminSchema = z.object({})

export const triggerActivationCheckAdminSchema = z.object({
  userId: z.string(),
})

export const syncRewardsAdminSchema = z.object({
  referrerId: z.string(),
})
