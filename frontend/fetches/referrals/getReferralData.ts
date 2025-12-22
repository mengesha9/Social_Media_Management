import { trpc } from "@/lib/trpc/client"

export async function getUserAgencyRole() {
  try {
    const result = await trpc.referral.getUserAgencyRole.query()
    return { data: result, error: null }
  } catch (error: any) {
    return {
      data: null,
      error: error?.message || "Failed to get user agency role",
    }
  }
}

export async function getReferralCode() {
  try {
    const result = await trpc.referral.getReferralCode.query({})
    return { data: result, error: null }
  } catch (error: any) {
    return {
      data: null,
      error: error?.message || "Failed to get referral code",
    }
  }
}

export async function getReferralStats() {
  try {
    const result = await trpc.referral.getReferralStats.query({})
    return { data: result, error: null }
  } catch (error: any) {
    return {
      data: null,
      error: error?.message || "Failed to get referral stats",
    }
  }
}

export async function getReferralsList() {
  try {
    const result = await trpc.referral.getReferralsList.query({})
    return { data: result, error: null }
  } catch (error: any) {
    return {
      data: null,
      error: error?.message || "Failed to get referrals list",
    }
  }
}

export async function getTierConfigs() {
  try {
    const result = await trpc.referral.getTiers.query({})
    return { data: result, error: null }
  } catch (error: any) {
    return {
      data: null,
      error: error?.message || "Failed to get tier configs",
    }
  }
}
