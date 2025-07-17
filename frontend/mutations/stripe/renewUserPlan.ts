"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import Stripe from "stripe"

export const renewUserPlan = async () => {
  const STRIPE_SK = getPrivateEnv("STRIPE_SK")

  if (!STRIPE_SK) {
    return { error: "STRIPE_SK is not set" }
  }

  const stripe = new Stripe(STRIPE_SK)

  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return { error: "User not found" }
  }

  if (user.plan === "free") {
    return { error: "User is on the free plan." }
  }

  try {
    // Get all subscriptions including canceled ones
    const allSubscriptions = await stripe.subscriptions.list({
      customer: user.stripeCustomerId,
      limit: 10,
    })

    // Find subscription that's either active, trialing, or set to cancel at period end
    const subscription = allSubscriptions.data.find(
      sub => (sub.status === "active" || sub.status === "trialing") || 
             (sub.cancel_at_period_end && sub.status !== "incomplete" && sub.status !== "incomplete_expired")
    )

    if (!subscription) {
      return { error: "No subscription found to renew." }
    }

    const renewedSubscription = await stripe.subscriptions.update(
      subscription.id,
      {
        cancel_at_period_end: false,
      }
    )

    // Return only serializable data
    return { 
      data: {
        id: renewedSubscription.id,
        status: renewedSubscription.status,
        cancelAtPeriodEnd: renewedSubscription.cancel_at_period_end,
        currentPeriodEnd: renewedSubscription.current_period_end,
      }, 
      error: null 
    }
  } catch (error) {
    console.error("Stripe subscription renewal failed:", error)
    return {
      error:
        "Failed to renew subscription. Please try again or contact support.",
    }
  }
}
