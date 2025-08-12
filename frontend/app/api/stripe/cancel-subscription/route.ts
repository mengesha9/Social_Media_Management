'use server'
import { NextResponse } from "next/server"
import Stripe from "stripe"
import { db, usersTable, eq } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import logger from "@squib/logger"

const stripe = new Stripe(process.env.STRIPE_SK!)

export async function POST() {
  try {
    const {data, error} = await getUserInfo()

    if (error || !data) {
      return NextResponse.json(
        { error: "Authentication required. Please log in to cancel subscription." },
        { status: 401 }
      )
    }

    // Get user data from our database
    const [userData] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, data.id))
      .limit(1)

    if (!userData) {
      return NextResponse.json(
        { error: "User profile not found. Please contact support." },
        { status: 404 }
      )
    }

    if (userData.plan === "free") {
      return NextResponse.json(
        { error: "User does not have an active subscription to cancel." },
        { status: 400 }
      )
    }

    // Get active subscriptions for this customer
    const subscriptions = await stripe.subscriptions.list({
      customer: userData.stripeCustomerId,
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

    // Update user plan to free immediately (they'll still have access until period ends)
    await db
      .update(usersTable)
      .set({ plan: "free" })
      .where(eq(usersTable.id, data.id))

    return NextResponse.json({
      subscriptionId: cancelledSubscription.id,
      cancelAt: cancelledSubscription.cancel_at,
      currentPeriodEnd: cancelledSubscription.current_period_end,
      message: "Subscription cancelled successfully. You'll retain access until the end of your billing period."
    })

  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    
    logger.error("Stripe subscription cancellation failed", {
      endpoint: "/api/stripe/cancel-subscription",
      method: "POST",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    })
    
    if (error instanceof Stripe.errors.StripeError) {
      return NextResponse.json(
        { error: `Stripe error: ${error.message}. Please try again or contact support.` },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { error: "Failed to cancel subscription. Please try again or contact support." },
      { status: 500 }
    )
  }
} 