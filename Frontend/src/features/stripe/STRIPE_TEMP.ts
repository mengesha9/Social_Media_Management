"use server"
import { db } from "@/db"
import { subscriptionsTable } from "@/db/schema"
import { getUserInfo } from "@/lib/database/user/getUserInfo"
import { and, eq, isNull } from "drizzle-orm"
import Stripe from "stripe"

const stripeSecretKey = process.env.STRIPE_SK!

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is not set")
}

const stripe = new Stripe(stripeSecretKey)

const PRICE_IDS = {
  MONTHLY: process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID!,
  HOURLY: process.env.NEXT_PUBLIC_HOURLY_PRICE_ID!,
  ADDITIONAL_AGENT: process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID!,
}

export const createHourlyCheckout = async () => {
  const user = await getUserInfo()
  if (!user) {
    throw new Error("User not found")
  }

  const session = await stripe.checkout.sessions.create({
    success_url: `http://localhost:3000/dashboard/stripe-test?success=true`,
    cancel_url: `http://localhost:3000/dashboard/stripe-test?success=false`,
    mode: "subscription",

    customer: user.stripeCustomerId,
    line_items: [
      {
        price: PRICE_IDS.HOURLY,
      },
    ],
  })

  return JSON.stringify(session)
}

export const createMonthlyCheckout = async () => {
  const user = await getUserInfo()
  if (!user) {
    throw new Error("User not found")
  }
  const session = await stripe.checkout.sessions.create({
    success_url: `http://localhost:3000/dashboard/stripe-test?success=true`,
    cancel_url: `http://localhost:3000/dashboard/stripe-test?success=false`,
    mode: "subscription",

    customer: user.stripeCustomerId,
    line_items: [
      {
        price: PRICE_IDS.MONTHLY,
        quantity: 1,
      },
    ],
  })

  return JSON.stringify(session)
}

export const cancelHourlyPlan = async () => {
  const user = await getUserInfo()
  if (!user) {
    throw new Error("User not found")
  }
  const subscription = await db.query.subscriptionsTable.findFirst({
    where: and(
      eq(subscriptionsTable.customerId, user.stripeCustomerId),
      eq(subscriptionsTable.subscriptionStatus, "active"),
      eq(subscriptionsTable.priceId, PRICE_IDS.HOURLY),
      isNull(subscriptionsTable.canceledAt)
    ),
  })
  if (!subscription) {
    throw new Error("Subscription not found")
  }
  const cancelledSubscription = await stripe.subscriptions.cancel(
    subscription.subscriptionId,
    {
      invoice_now: true,
    }
  )
  return JSON.stringify(cancelledSubscription)
}

export const cancelMonthlyPlan = async () => {
  const user = await getUserInfo()
  if (!user) {
    throw new Error("User not found")
  }
  const subscription = await db.query.subscriptionsTable.findFirst({
    where: and(
      eq(subscriptionsTable.customerId, user.stripeCustomerId),
      eq(subscriptionsTable.subscriptionStatus, "active"),
      eq(subscriptionsTable.priceId, PRICE_IDS.MONTHLY),
      isNull(subscriptionsTable.canceledAt)
    ),
  })
  if (!subscription) {
    throw new Error("Subscription not found")
  }
  const cancelledSubscription = await stripe.subscriptions.update(
    subscription.subscriptionId,
    {
      cancel_at_period_end: true,
    }
  )
  return JSON.stringify(cancelledSubscription)
}

export const cancelAdditionalAgentPlan = async () => {
  const user = await getUserInfo()
  if (!user) {
    throw new Error("User not found")
  }
  const subscription = await db.query.subscriptionsTable.findFirst({
    where: and(
      eq(subscriptionsTable.customerId, user.stripeCustomerId),
      eq(subscriptionsTable.subscriptionStatus, "active"),
      eq(subscriptionsTable.priceId, PRICE_IDS.ADDITIONAL_AGENT),
      isNull(subscriptionsTable.canceledAt)
    ),
  })
  if (!subscription) {
    throw new Error("Subscription not found")
  }
  const cancelledSubscription = await stripe.subscriptions.update(
    subscription.subscriptionId,
    {
      cancel_at_period_end: true,
    }
  )
  return JSON.stringify(cancelledSubscription)
}

export const addAdditionalAgent = async () => {
  const user = await getUserInfo()
  if (!user) {
    throw new Error("User not found")
  }
  const session = await stripe.checkout.sessions.create({
    success_url: `http://localhost:3000/dashboard/stripe-test?success=true`,
    cancel_url: `http://localhost:3000/dashboard/stripe-test?success=false`,
    mode: "subscription",

    customer: user.stripeCustomerId,
    line_items: [
      {
        price: PRICE_IDS.ADDITIONAL_AGENT,
        quantity: 1,
      },
    ],
  })
  return JSON.stringify(session)
}

export const renewSubscription = async (subscriptionID: string) => {
  const user = await getUserInfo()
  if (!user) {
    throw new Error("User not found")
  }
  const subscription = await db.query.subscriptionsTable.findFirst({
    where: and(
      eq(subscriptionsTable.customerId, user.stripeCustomerId),
      eq(subscriptionsTable.subscriptionStatus, "canceled"),
      eq(subscriptionsTable.subscriptionId, subscriptionID)
    ),
  })
  if (!subscription) {
    throw new Error("Subscription not found")
  }
  const renewedSubscription = await stripe.subscriptions.update(
    subscription.subscriptionId,
    {
      cancel_at_period_end: false,
    }
  )
  return JSON.stringify(renewedSubscription)
}

export const cancelSubscription = async (subscriptionID: string) => {
  const user = await getUserInfo()
  if (!user) {
    throw new Error("User not found")
  }
  const subscription = await db.query.subscriptionsTable.findFirst({
    where: and(
      eq(subscriptionsTable.customerId, user.stripeCustomerId),
      eq(subscriptionsTable.subscriptionId, subscriptionID)
    ),
  })
  if (!subscription) {
    throw new Error("Subscription not found")
  }
  const cancelledSubscription = await stripe.subscriptions.update(
    subscription.subscriptionId,
    {
      cancel_at_period_end: true,
    }
  )
  return JSON.stringify(cancelledSubscription)
}
