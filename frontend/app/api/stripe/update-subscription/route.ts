'use server'
import { NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import { db, usersTable, eq } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { PRICE_IDS } from "@/constants/stripe"
import logger from "@squib/logger"

const stripe = new Stripe(process.env.STRIPE_SK!)

export async function POST(request: NextRequest) {
  try {
    
    const { data: user, error } = await getUserInfo()

    if (error || !user) {
      logger.error("User authentication failed for subscription update", {
        endpoint: "/api/stripe/update-subscription",
        method: "POST",
        error: error,
        timestamp: new Date().toISOString()
      })
      return NextResponse.json(
        { error: "Authentication required. Please log in to update subscription." },
        { status: 401 }
      )
    }

    const body = await request.json()
    const { targetPlan, billingInterval } = body as { 
      targetPlan: "STANDARD" | "PRO"
      billingInterval: "monthly" | "yearly" 
    }

    if (!targetPlan || !billingInterval) {
      return NextResponse.json(
        { error: "Target plan and billing interval are required." },
        { status: 400 }
      )
    }

    // Get user data from our database
    const [userData] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .limit(1)

    if (!userData) {
      return NextResponse.json(
        { error: "User profile not found. Please contact support." },
        { status: 404 }
      )
    }

    if (!userData.stripeCustomerId) {
      return NextResponse.json(
        { error: "No Stripe customer ID found." },
        { status: 400 }
      )
    }
    
    const subscriptions = await stripe.subscriptions.list({
      customer: userData.stripeCustomerId,
      status: "active",
      limit: 10,
    })

    if (subscriptions.data.length === 0) {
      // Check if they have a trialing subscription
      const trialingSubscriptions = await stripe.subscriptions.list({
        customer: userData.stripeCustomerId,
        status: "trialing",
        limit: 10,
      })
      
      if (trialingSubscriptions.data.length === 0) {
        return NextResponse.json(
          { error: "No active subscription found. Please ensure you have an active subscription before changing plans." },
          { status: 404 }
        )
      }
      
      // Use the trialing subscription if no active subscription
      subscriptions.data = trialingSubscriptions.data
    }

    const activeSubscription = subscriptions.data[0]
    
    // Determine the new price ID based on target plan and billing interval
    let newPriceId: string
    const priceKey = `${targetPlan}${billingInterval === 'yearly' ? '_YEARLY' : ''}` as keyof typeof PRICE_IDS
    newPriceId = PRICE_IDS[priceKey]

    if (!newPriceId) {
      logger.error("Invalid plan configuration - price ID not found", {
        endpoint: "/api/stripe/update-subscription",
        method: "POST",
        userId: user.id,
        userEmail: user.email,
        priceKey,
        targetPlan,
        billingInterval,
        timestamp: new Date().toISOString()
      })
      return NextResponse.json(
        { error: "Invalid plan configuration. Price ID not found." },
        { status: 400 }
      )
    }

    // Check if user is trying to change to the same plan
    const currentPriceId = activeSubscription.items.data[0].price.id
    if (currentPriceId === newPriceId) {
      return NextResponse.json(
        { error: "You are already on this plan." },
        { status: 400 }
      )
    }

    // Update the subscription with the new price
    // Stripe will automatically handle proration
    const updatedSubscription = await stripe.subscriptions.update(
      activeSubscription.id,
      {
        items: [
          {
            id: activeSubscription.items.data[0].id,
            price: newPriceId,
          },
        ],
        // Use default proration behavior (create_prorations)
        // This will credit the user for unused time on the old plan
        proration_behavior: 'create_prorations',
      }
    )

    // Update the database to match the new Stripe subscription
    const newPlan = targetPlan.toLowerCase() as "standard" | "pro"
    await db
      .update(usersTable)
      .set({
        plan: newPlan,
        billingInterval: billingInterval,
      })
      .where(eq(usersTable.id, user.id))

 

    // Get the upcoming invoice to show proration details
    const upcomingInvoice = await stripe.invoices.retrieveUpcoming({
      customer: userData.stripeCustomerId,
    })

    return NextResponse.json({
      subscriptionId: updatedSubscription.id,
      status: updatedSubscription.status,
      currentPriceId: updatedSubscription.items.data[0].price.id,
      upcomingInvoice: {
        amountDue: upcomingInvoice.amount_due,
        amountPaid: upcomingInvoice.amount_paid,
        amountRemaining: upcomingInvoice.amount_remaining,
        total: upcomingInvoice.total,
        subtotal: upcomingInvoice.subtotal,
        currency: upcomingInvoice.currency,
      },
      message: "Subscription updated successfully. Changes will be reflected in your next invoice.",
    })

  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    const body = await request.json().catch(() => ({ targetPlan: "unknown", billingInterval: "unknown" }))
    
    logger.error("Stripe subscription update failed", {
      endpoint: "/api/stripe/update-subscription",
      method: "POST",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      targetPlan: body.targetPlan,
      billingInterval: body.billingInterval,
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
      { error: "Failed to update subscription. Please try again or contact support." },
      { status: 500 }
    )
  }
}