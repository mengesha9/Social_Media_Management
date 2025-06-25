import { NextResponse } from "next/server"
import Stripe from "stripe"
import { db, usersTable, eq } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"

const stripe = new Stripe(process.env.STRIPE_SK!)

export async function POST() {
  try {
    const {data, error} = await getUserInfo()
    
    if (error || !data) {
      return NextResponse.json(
        { error: "Authentication required. Please log in to create a subscription." },
        { status: 401 }
      )
    }

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, data.id))
      .limit(1)

    if (!user) {
      return NextResponse.json(
        { error: "User profile not found. Please contact support." },
        { status: 404 }
      )
    }

    if (user.plan === "monthly") {
      return NextResponse.json(
        { error: "User already has an active monthly subscription." },
        { status: 400 }
      )
    }

    const monthlyPriceId = process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID
    if (!monthlyPriceId) {
      return NextResponse.json(
        { error: "Subscription configuration error. Monthly price ID not found." },
        { status: 500 }
      )
    }

    // Create subscription in Stripe
    const subscription = await stripe.subscriptions.create({
      customer: user.stripeCustomerId,
      items: [
        {
          price: monthlyPriceId,
        },
      ],
      payment_behavior: "default_incomplete",
      payment_settings: { save_default_payment_method: "on_subscription" },
    })

    // Update user plan to monthly in database
    await db
      .update(usersTable)
      .set({ plan: "monthly" })
      .where(eq(usersTable.id, data.id))

    const paymentIntent = await stripe.paymentIntents.create({
        amount: 50000,
        currency: "usd",
        automatic_payment_methods: {
            enabled: true,
        },
    })

    return NextResponse.json({
      subscriptionId: subscription.id,
      clientSecret: paymentIntent?.client_secret,
      message: "Subscription created successfully"
    })

  } catch (error) {
    console.error("Stripe subscription creation failed:", error)
    
    if (error instanceof Stripe.errors.StripeError) {
      return NextResponse.json(
        { error: `Stripe error: ${error.message}. Please check your payment method or contact support.` },
        { status: 400 }
      )
    }
    
    return NextResponse.json(
      { error: "Failed to create subscription. Please try again or contact support." },
      { status: 500 }
    )
  }
} 