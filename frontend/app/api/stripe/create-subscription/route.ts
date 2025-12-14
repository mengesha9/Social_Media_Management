import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, eq, usersTable } from "@squib/db"
import logger from "@squib/logger"
import { NextResponse } from "next/server"
import Stripe from "stripe"

const stripe = new Stripe(process.env.STRIPE_SK!)

export async function POST(request: Request) {
  try {
    const { data, error } = await getUserInfo()

    if (error || !data) {
      return NextResponse.json(
        { error: "Authentication required. Please log in to create a subscription." },
        { status: 401 },
      )
    }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, data.id)).limit(1)

    if (!user) {
      return NextResponse.json(
        { error: "User profile not found. Please contact support." },
        { status: 404 },
      )
    }

    // Check if user already has a paid subscription
    if (user.plan === "standard" || user.plan === "pro") {
      return NextResponse.json(
        { error: `User already has an active ${user.plan} subscription.` },
        { status: 400 },
      )
    }

    const body = await request.json()
    const { planType = "pro", billingInterval = "monthly" } = body

    let priceId: string | undefined
    if (planType === "standard") {
      priceId =
        billingInterval === "yearly"
          ? process.env.NEXT_PUBLIC_STANDARD_YEARLY_PRICE_ID
          : process.env.NEXT_PUBLIC_STANDARD_PRICE_ID
    } else if (planType === "pro") {
      priceId =
        billingInterval === "yearly"
          ? process.env.NEXT_PUBLIC_PRO_YEARLY_PRICE_ID
          : process.env.NEXT_PUBLIC_PRO_PRICE_ID
    }

    if (!priceId) {
      return NextResponse.json(
        {
          error: `Subscription configuration error. ${planType} ${billingInterval} price ID not found.`,
        },
        { status: 500 },
      )
    }

    // Get referral discount if user was referred
    let referralDiscountCouponId: string | undefined
    try {
      const { getReferralDiscountCoupon } =
        await import("@/mutations/stripe/getReferralDiscountCoupon")
      referralDiscountCouponId = await getReferralDiscountCoupon(user.id)
    } catch (error) {
      logger.warn("Failed to get referral discount for subscription", { error, userId: user.id })
    }

    // Create subscription in Stripe
    const subscription = await stripe.subscriptions.create({
      customer: user.stripeCustomerId,
      items: [
        {
          price: priceId,
        },
      ],
      ...(referralDiscountCouponId && {
        discounts: [
          {
            coupon: referralDiscountCouponId,
          },
        ],
      }),
      payment_behavior: "default_incomplete",
      payment_settings: { save_default_payment_method: "on_subscription" },
      expand: ["latest_invoice.payment_intent"],
    })

    const invoice = subscription.latest_invoice as Stripe.Invoice
    const paymentIntent = invoice.payment_intent as Stripe.PaymentIntent

    if (!paymentIntent || !paymentIntent.client_secret) {
      await stripe.subscriptions.cancel(subscription.id)
      return NextResponse.json(
        { error: "Failed to initialize payment. Please try again." },
        { status: 500 },
      )
    }

    return NextResponse.json({
      subscriptionId: subscription.id,
      clientSecret: paymentIntent.client_secret,
      message: "Subscription created successfully",
    })
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))

    logger.error("Stripe subscription creation failed", {
      endpoint: "/api/stripe/create-subscription",
      method: "POST",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })

    if (error instanceof Stripe.errors.StripeError) {
      return NextResponse.json(
        {
          error: `Stripe error: ${error.message}. Please check your payment method or contact support.`,
        },
        { status: 400 },
      )
    }

    return NextResponse.json(
      { error: "Failed to create subscription. Please try again or contact support." },
      { status: 500 },
    )
  }
}
