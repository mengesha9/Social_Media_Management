import { expressFetch } from "@/lib/express/express-fetch"

export async function getReferralCode() {
  return expressFetch<{ code: string }>("/referrals/code", {
    method: "GET",
  })
}

export async function getReferralStats() {
  return expressFetch<{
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
  }>("/referrals/stats", {
    method: "GET",
  })
}

export async function getReferralsList() {
  return expressFetch<
    Array<{
      id: string
      status: "signup" | "verified" | "activated"
      referredName: string | null
      referredEmail: string | null
      signupAt: string | null
      verifiedAt: string | null
      activatedAt: string | null
      referredUser: {
        id: string
        fullName: string
        email: string
        createdAt: string
      } | null
      rewards: Array<{
        id: string
        rewardType: "credit" | "cash" | "discount"
        rewardAmount: string | null
        rewardDescription: string
        status: "pending" | "earned" | "paid" | "cancelled"
      }>
    }>
  >("/referrals/list", {
    method: "GET",
  })
}

export async function getTierConfigs() {
  return expressFetch<
    Array<{
      id: string
      tier: "tier_1" | "tier_2" | "tier_3"
      minReferrals: number
      maxReferrals: number | null
      activationRewardType: "credit" | "cash" | "discount"
      activationRewardAmount: string | null
      activationRewardDescription: string
    }>
  >("/referrals/tiers", {
    method: "GET",
  })
}
