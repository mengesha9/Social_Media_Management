"use server"

import { PRICE_IDS } from "@/constants/stripe"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import logger from "@squib/logger"
import { headers } from "next/headers"
import Stripe from "stripe"

export const createTrialCheckout = async (
  planType: "standard" | "pro" = "pro",
  billingInterval: "monthly" | "yearly" = "monthly",
  pendingAgentType?: "twitter" | "linkedin",
) => {
  const headersList = await headers()
  const APP_URL = headersList.get("X-App-Url")

  if (!APP_URL) {
    return { error: "APP_URL header is not set" }
  }

  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return { error: "User not found" }
  }

  // Check if user has already used trial or trial is not available
  if (user.hasUsedTrial) {
    return { error: "You have already used your free trial" }
  }

  // Check if trial is available for this user
  if (!user.trialAvailability) {
    return { error: "Trial not available. Please proceed with standard checkout." }
  }

  // Check if user already has a paid plan
  if (user.plan === "standard" || user.plan === "pro" || user.plan === "trial") {
    return { error: "You already have an active subscription" }
  }

  const STRIPE_SK = getPrivateEnv("STRIPE_SK")
  if (!STRIPE_SK) {
    return { error: "STRIPE_SK is not set" }
  }

  const stripe = new Stripe(STRIPE_SK)

  try {
    // Get referral discount if user was referred
    const { getReferralDiscountCoupon } = await import("./getReferralDiscountCoupon")
    const referralDiscountCouponId = await getReferralDiscountCoupon(user.id)

    // Create success URL based on whether there's a pending agent type
    const successUrl = pendingAgentType
      ? `${APP_URL}/dashboard/overview?trial=success&createAgent=${pendingAgentType}`
      : `${APP_URL}/dashboard/overview?trial=success`

    // Create checkout session with 5-day trial
    const session = await stripe.checkout.sessions.create({
      success_url: successUrl,
      cancel_url: `${APP_URL}/dashboard/agents/checkout?error=cancel`,
      mode: "subscription",
      customer: user.stripeCustomerId,
      allow_promotion_codes: true,
      discounts: referralDiscountCouponId
        ? [
            {
              coupon: referralDiscountCouponId,
            },
          ]
        : undefined,
      subscription_data: {
        trial_period_days: 5,
      },
      line_items: [
        {
          price:
            planType === "standard"
              ? billingInterval === "yearly"
                ? PRICE_IDS.STANDARD_YEARLY
                : PRICE_IDS.STANDARD
              : billingInterval === "yearly"
                ? PRICE_IDS.PRO_YEARLY
                : PRICE_IDS.PRO,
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
    logger.error("Failed to create trial checkout session", {
      context: "createTrialCheckout",
      userId: user.id,
      userEmail: user.email,
      planType,
      billingInterval,
      pendingAgentType,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })

    return { error: "Failed to create checkout session" }
  }
}
