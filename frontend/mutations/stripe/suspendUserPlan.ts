"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import Stripe from "stripe"

export const suspendUserPlan = async () => {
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
    return { error: "User does not have an active subscription to cancel." }
  }

  if (!user.stripeCustomerId) {
    return { error: "No Stripe customer ID found." }
  }

  try {
    // Get all subscriptions including trialing ones
    const allSubscriptions = await stripe.subscriptions.list({
      customer: user.stripeCustomerId,
      limit: 10,
    })

    // Filter for active or trialing subscriptions
    const activeSubscriptions = allSubscriptions.data.filter(
      sub => sub.status === "active" || sub.status === "trialing"
    )

    if (activeSubscriptions.length === 0) {
      return { error: "No active subscription found to cancel." }
    }

    const activeSubscription = activeSubscriptions[0]

    const cancelledSubscription = await stripe.subscriptions.update(
      activeSubscription.id,
      {
        cancel_at_period_end: true,
      }
    )

    // Return only serializable data
    return { 
      data: {
        id: cancelledSubscription.id,
        cancelAt: cancelledSubscription.cancel_at,
        currentPeriodEnd: cancelledSubscription.current_period_end,
      }, 
      error: null 
    }
  } catch (error) {
    console.error("Stripe subscription cancellation failed:", error)
    return {
      error:
        "Failed to cancel subscription. Please try again or contact support.",
    }
  }
}
