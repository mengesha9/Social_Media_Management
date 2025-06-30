"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import Stripe from "stripe"

export const getSubscriptionInfo = async () => {
  const STRIPE_SK = getPrivateEnv("STRIPE_SK")

  if (!STRIPE_SK) {
    return { error: "STRIPE_SK is not set" }
  }

  const stripe = new Stripe(STRIPE_SK)

  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return { error: "User not found" }
  }

  if (!user.stripeCustomerId) {
    return { error: "User does not have a Stripe customer ID." }
  }

  try {
    const subscriptions = await stripe.subscriptions.list({
      customer: user.stripeCustomerId,
      status: "active",
      limit: 1,
    })

    const invoices = await stripe.invoices.list({
      customer: user.stripeCustomerId,
      limit: 3,
    })

    const charges = await stripe.charges.list({
      customer: user.stripeCustomerId,
      limit: 3,
    });

    if (subscriptions.data.length === 0) {
      return { data: null, error: "No active subscription found." }
    }

    const subscription = subscriptions.data[0]

    return {
      data: {
        status: subscription.status,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        currentPeriodEnd: subscription.current_period_end,
        cancelAt: subscription.cancel_at,
        invoices: invoices.data,
        charges: charges.data,
      },
      error: null,
    }
  } catch {
    return {
      error:
        "Failed to fetch subscription info. Please try again or contact support.",
    }
  }
} 