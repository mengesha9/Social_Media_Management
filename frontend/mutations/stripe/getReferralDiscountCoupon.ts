"use server"

import { getPrivateEnv } from "@/utils/getPrivateEnv"
import logger from "@squib/logger"
import Stripe from "stripe"

const STRIPE_SK = getPrivateEnv("STRIPE_SK")
const stripe = STRIPE_SK ? new Stripe(STRIPE_SK) : null

/**
 * Get or create a Stripe coupon for referral discount
 * Returns the coupon ID if discount is available, undefined otherwise
 */
export async function getReferralDiscountCoupon(userId: string): Promise<string | undefined> {
  if (!stripe) {
    return undefined
  }

  try {
    const expressUrl = process.env.EXPRESS_URL || process.env.NEXT_PUBLIC_EXPRESS_URL
    const expressSecret = process.env.EXPRESS_SECRET || process.env.NEXT_PUBLIC_EXPRESS_SECRET

    if (!expressUrl || !expressSecret) {
      return undefined
    }

    // Call express API to get discount
    const discountResponse = await fetch(`${expressUrl}/referrals/discount?userId=${userId}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Express-Secret": expressSecret,
      },
    })

    if (!discountResponse.ok) {
      return undefined
    }

    const discountData = await discountResponse.json()
    if (!discountData.success || !discountData.data?.discount) {
      return undefined
    }

    const discountPercent = discountData.data.discount

    // Create or get a Stripe coupon for this discount
    // Use a consistent coupon ID format for referral discounts
    const couponId = `referral_${discountPercent}off`

    try {
      // Try to retrieve existing coupon
      await stripe.coupons.retrieve(couponId)
      return couponId
    } catch {
      // Coupon doesn't exist, create it
      await stripe.coupons.create({
        id: couponId,
        percent_off: discountPercent,
        duration: "once", // Only apply to first month
        name: `Referral ${discountPercent}% Off`,
      })
      return couponId
    }
  } catch (error) {
    // Don't fail checkout if discount fetch fails
    logger.warn("Failed to get referral discount coupon", { error, userId })
    return undefined
  }
}
