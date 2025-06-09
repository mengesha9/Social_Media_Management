"use server"
import { NextResponse } from "next/server"
import Stripe from "stripe"
import { getUserInfo } from "@/fetches/user/getUserInfo"

const stripe = new Stripe(process.env.STRIPE_SK!)

export async function POST() {
  try {
    const { data: user, error } = await getUserInfo()

    if (error || !user) {
      return NextResponse.json(
        {
          error:
            "Authentication required. Please log in to cancel subscription.",
        },
        { status: 401 }
      )
    }

    if (user.plan === "free") {
      return NextResponse.json(
        { error: "User does not have an active subscription to cancel." },
        { status: 400 }
      )
    }

    // Get active subscriptions for this customer
    const subscriptions = await stripe.subscriptions.list({
      customer: user.stripeCustomerId,
      status: "active",
      limit: 10,
    })

    if (subscriptions.data.length === 0) {
      return NextResponse.json(
        { error: "No active subscription found for this customer." },
        { status: 404 }
      )
    }

    // Find the first active subscription (assuming one subscription per customer)
    const activeSubscription = subscriptions.data[0]

    // Cancel subscription at period end (let them use it until billing cycle ends)
    const cancelledSubscription = await stripe.subscriptions.update(
      activeSubscription.id,
      {
        cancel_at_period_end: true,
      }
    )

    return NextResponse.json({
      subscriptionId: cancelledSubscription.id,
      cancelAt: cancelledSubscription.cancel_at,
      currentPeriodEnd: cancelledSubscription.current_period_end,
      message:
        "Subscription cancelled successfully. You'll retain access until the end of your billing period.",
    })
  } catch (error) {
    console.error("Stripe subscription cancellation failed:", error)

    if (error instanceof Stripe.errors.StripeError) {
      return NextResponse.json(
        {
          error: `Stripe error: ${error.message}. Please try again or contact support.`,
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      {
        error:
          "Failed to cancel subscription. Please try again or contact support.",
      },
      { status: 500 }
    )
  }
}
