"use server"

import { PRICE_IDS } from "@/constants/stripe"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { headers } from "next/headers"
import Stripe from "stripe"
import { db, eq, usersTable } from "@squib/db"

export const createTrialCheckout = async () => {
  const headersList = await headers()
  const APP_URL = headersList.get("X-App-Url")

  if (!APP_URL) {
    return { error: "APP_URL header is not set" }
  }

  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return { error: "User not found" }
  }

  // Check if user has already used trial
  if (user.hasUsedTrial) {
    return { error: "You have already used your free trial" }
  }

  // Check if user already has a paid plan
  if (user.plan === "monthly" || user.plan === "trial") {
    return { error: "You already have an active subscription" }
  }

  const STRIPE_SK = getPrivateEnv("STRIPE_SK")
  if (!STRIPE_SK) {
    return { error: "STRIPE_SK is not set" }
  }

  const stripe = new Stripe(STRIPE_SK)

  try {
    // Create checkout session with 3-day trial
    const session = await stripe.checkout.sessions.create({
      success_url: `${APP_URL}/dashboard/agents?trial=success`,
      cancel_url: `${APP_URL}/dashboard/agents/checkout?error=cancel`,
      mode: "subscription",
      customer: user.stripeCustomerId,
      allow_promotion_codes: true,
      subscription_data: {
        trial_period_days: 3,
      },
      line_items: [
        {
          price: PRICE_IDS.MONTHLY,
          quantity: 1,
        },
      ],
    })

    // Don't update user here - only update after successful checkout via webhook
    // This prevents users from "using" their trial if they abandon the checkout

    // Redirect to Stripe checkout
    if (typeof window !== "undefined") {
      window.location.href = session.url!
    }

    // Only return the URL, not the full session object
    return { data: { url: session.url }, error: null }
  } catch (error) {
    console.error("Failed to create trial checkout session: ", error)
    return { error: "Failed to create checkout session" }
  }
}
