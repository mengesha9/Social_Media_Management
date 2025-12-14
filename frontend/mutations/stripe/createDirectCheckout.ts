"use server"

import { PRICE_IDS } from "@/constants/stripe"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import logger from "@squib/logger"
import { headers } from "next/headers"
import Stripe from "stripe"

export const createDirectCheckout = async (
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

  // Check if user already has a paid plan
  if (user.plan === "standard" || user.plan === "pro") {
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
      ? `${APP_URL}/dashboard/overview?checkout=success&createAgent=${pendingAgentType}`
      : `${APP_URL}/dashboard/overview?checkout=success`

    // Create checkout session WITHOUT trial
    const sessionConfig: Stripe.Checkout.SessionCreateParams = {
      success_url: successUrl,
      cancel_url: `${APP_URL}/dashboard/agents/checkout?error=cancel`,
      mode: "subscription",
      customer: user.stripeCustomerId,
      allow_promotion_codes: true,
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
    }

    // Apply referral discount if available
    if (referralDiscountCouponId) {
      sessionConfig.discounts = [{ coupon: referralDiscountCouponId }]
    }

    const session = await stripe.checkout.sessions.create(sessionConfig)

    // Only return the URL, not the full session object
    return { data: { url: session.url }, error: null }
  } catch (error) {
    logger.error("Failed to create direct checkout session", {
      context: "createDirectCheckout",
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
