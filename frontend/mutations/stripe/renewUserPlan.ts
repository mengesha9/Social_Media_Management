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
    const subscriptions = await stripe.subscriptions.list({
      customer: user.stripeCustomerId,
      status: "active",
      limit: 1,
    })

    if (subscriptions.data.length === 0) {
      return { error: "No active subscription found to renew." }
    }

    const activeSubscription = subscriptions.data[0]

    const renewedSubscription = await stripe.subscriptions.update(
      activeSubscription.id,
      {
        cancel_at_period_end: false,
      }
    )

    return { data: renewedSubscription, error: null }
  } catch (error) {
    console.error("Stripe subscription renewal failed:", error)
    return {
      error:
        "Failed to renew subscription. Please try again or contact support.",
    }
  }
}
