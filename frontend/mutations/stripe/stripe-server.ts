"use server"
import { PRICE_IDS } from "@/constants/stripe"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { headers } from "next/headers"
import Stripe from "stripe"

export const createSubscriptionCheckout = async (
  plan: keyof typeof PRICE_IDS,
  redirectBase: string = "/onboarding/checkout/success",
  rejectBase: string = "/onboarding/checkout"
) => {
  const headersList = await headers()
  const APP_URL = headersList.get("X-App-Url")

  if (!APP_URL) {
    return JSON.stringify({
      data: null,
      error: "APP_URL header is not set",
    })
  }

  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return JSON.stringify({
      data: null,
      error: "User not found",
    })
  }
  const STRIPE_SK = getPrivateEnv("STRIPE_SK")
  if (!STRIPE_SK) {
    return JSON.stringify({
      data: null,
      error: "STRIPE_SK is not set",
    })
  }

  const stripe = new Stripe(STRIPE_SK)

  if (!stripe) {
    return JSON.stringify({
      data: null,
      error: "Stripe is not set",
    })
  }

  try {
    const session = await stripe.checkout.sessions.create({
      success_url: `${APP_URL}${redirectBase}`,
      cancel_url: `${APP_URL}${rejectBase}?error=cancel`,
      mode: "subscription",
      customer: user.stripeCustomerId,
      allow_promotion_codes: true,

      line_items: [
        {
          price: PRICE_IDS[plan],
          quantity: 1,
        },
      ],
    })
    return JSON.stringify({
      data: session,
      error: null,
    })
  } catch (error) {
    console.error("Failed to create checkout session: ", error)
    return JSON.stringify({
      data: null,
      error: "Failed to create checkout session",
    })
  }
}
