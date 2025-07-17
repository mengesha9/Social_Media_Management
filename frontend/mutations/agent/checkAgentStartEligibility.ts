"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function checkAgentStartEligibility() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return { eligible: false, error: "User not found" }
  }

  // Check if user has a paid plan or active trial
  if (user.plan === "standard" || user.plan === "pro" || user.plan === "trial") {
    // If on trial, check if trial is still active
    if (user.plan === "trial" && user.trialEndsAt) {
      const now = new Date()
      const trialEnd = new Date(user.trialEndsAt)

      if (now > trialEnd) {
        return {
          eligible: false,
          error: "Your trial has expired. Please subscribe to continue.",
          needsCheckout: true,
        }
      }
    }

    return { eligible: true, error: null }
  }

  // User is on free plan - needs to checkout
  return {
    eligible: false,
    error: "Please subscribe to start your agent",
    needsCheckout: true,
  }
}
