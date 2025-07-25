"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import Stripe from "stripe"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { headers } from "next/headers"

const ADDITIONAL_AGENT_PRICE_ID = process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID

export async function createAdditionalAgentCheckout() {
  try {
    const headersList = await headers()
    const APP_URL = headersList.get("X-App-Url")

    if (!APP_URL) {
      return {
        data: null,
        error: "APP_URL header is not set",
      }
    }

    if (!ADDITIONAL_AGENT_PRICE_ID) {
      return {
        data: null,
        error: "Additional agent pricing not configured",
      }
    }

    const STRIPE_SK = getPrivateEnv("STRIPE_SK")
    if (!STRIPE_SK) {
      return {
        data: null,
        error: "Stripe is not configured",
      }
    }

    const stripe = new Stripe(STRIPE_SK)

    const { data: user, error } = await getUserInfo()

    if (error || !user) {
      notFound()
    }

    // Only pro users can purchase additional agents
    if (user.plan !== "pro") {
      return {
        data: null,
        error: "Only Pro plan users can purchase additional agent slots",
      }
    }

    // Create Stripe checkout session for additional agent
    const session = await stripe.checkout.sessions.create({
      customer: user.stripeCustomerId,
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price: ADDITIONAL_AGENT_PRICE_ID,
          quantity: 1,
        },
      ],
      success_url: `${APP_URL}/dashboard/agents?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${APP_URL}/dashboard/agents`,
      metadata: {
        userId: user.id,
        type: "additional_agent",
      },
      subscription_data: {
        metadata: {
          userId: user.id,
          type: "additional_agent",
        },
      },
    })

    return {
      data: { url: session.url },
      error: null,
    }
  } catch (error) {
    console.error("Create additional agent checkout error:", error)
    return {
      data: null,
      error: "Failed to create checkout session",
    }
  }
}