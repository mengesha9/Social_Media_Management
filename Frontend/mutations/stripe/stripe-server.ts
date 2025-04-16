"use server"

import { PRICE_IDS } from "@/constants/stripe"
import { db } from "@/db"
import { subscriptionsTable } from "@/db/schema"
import { getUsersRunningAgents } from "@/fetches/agent/getUsersRunningAgents"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { and, eq, isNotNull, isNull } from "drizzle-orm"
import { headers } from "next/headers"
import "server-only"
import Stripe from "stripe"

export const upgradeFromHourlyToMonthly = async () => {
  const headersList = await headers()
  const APP_URL = headersList.get("X-App-Url")

  if (!APP_URL) {
    return JSON.stringify({ data: null, error: "App URL not found" })
  }

  const { data: user, error } = await getUserInfo()
  if (!user || error) {
    return JSON.stringify({ data: null, error: "User not found" })
  }

  if (!user.emailVerified) {
    return JSON.stringify({
      data: null,
      error: "Please verify your email to upgrade",
    })
  }

  const runningAgents = await getUsersRunningAgents(user.id)
  if (runningAgents.error) {
    return JSON.stringify({
      data: null,
      error: runningAgents.error,
    })
  }
  if (runningAgents.data.length > 0) {
    return JSON.stringify({
      data: null,
      error: "Cannot upgrade hourly subscription with running agents",
    })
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
    return JSON.stringify({
      data: null,
      error: "Subscription not found",
    })
  }

  const STRIPE_SK = getPrivateEnv("STRIPE_SK")

  if (!STRIPE_SK) {
    return JSON.stringify({
      data: null,
      error: "Stripe Secret Key not found",
    })
  }

  const stripe = new Stripe(STRIPE_SK)

  if (!stripe) {
    return JSON.stringify({
      data: null,
      error: "Failed to create Stripe client",
    })
  }

  // we are going to create a proration for the user for the amount they have already used
  const currentHourlyInvoice = await stripe.invoices.retrieveUpcoming({
    subscription: subscription.subscriptionId,
  })
  let prorationAmount = currentHourlyInvoice.lines.data.reduce(
    (acc, line) => acc + line.amount,
    0
  )
  if (prorationAmount > 200000) {
    // cap the proration amount at $2000
    prorationAmount = 200000
  }
  // now create a coupon for the proration amount
  const prorationCoupon = await stripe.coupons.create({
    amount_off: prorationAmount,
    currency: "usd",
    name: "Hourly to Monthly Upgrade Coupon",
  })
  const session = await stripe.checkout.sessions.create({
    success_url: `${APP_URL}/dashboard/settings/subscription-success?plan=growth`,
    cancel_url: `${APP_URL}/dashboard/settings?tab=subscription&success=false`,
    mode: "subscription",

    customer: user.stripeCustomerId,
    line_items: [
      {
        price: PRICE_IDS.MONTHLY,
        quantity: 1,
      },
    ],
    ...(prorationCoupon && {
      discounts: [
        {
          coupon: prorationCoupon.id,
        },
      ],
    }),
  })
  return JSON.stringify({ data: session, error: null })
}

export const createSubscriptionCheckout = async (
  plan: "HOURLY" | "MONTHLY" | "ADDITIONAL_AGENT"
) => {
  try {
    const headersList = await headers()
    const APP_URL = headersList.get("X-App-Url")

    if (!APP_URL) {
      return JSON.stringify({ data: null, error: "App URL not found" })
    }
    const { data: user, error } = await getUserInfo()
    if (!user || error) {
      return JSON.stringify({ data: null, error: "User not found" })
    }
    if (!user.emailVerified) {
      return JSON.stringify({
        data: null,
        error: "Please verify your email to upgrade",
      })
    }

    const STRIPE_SK = getPrivateEnv("STRIPE_SK")

    if (!STRIPE_SK) {
      return JSON.stringify({
        data: null,
        error: "Stripe Secret Key not found",
      })
    }

    const stripe = new Stripe(STRIPE_SK)

    if (!stripe) {
      return JSON.stringify({
        data: null,
        error: "Failed to create Stripe client",
      })
    }

    const session = await stripe.checkout.sessions.create({
      success_url: `${APP_URL}/dashboard/settings/subscription-success?plan=${plan === "HOURLY" ? "basic" : "growth"}`,
      cancel_url: `${APP_URL}/dashboard/settings?tab=subscription&success=false`,
      mode: "subscription",

      customer: user.stripeCustomerId,
      line_items: [
        {
          price: PRICE_IDS[plan],
          quantity: plan === "HOURLY" ? undefined : 1,
        },
      ],
    })

    return JSON.stringify({ data: session, error: null })
  } catch (error) {
    console.error(error)
    return JSON.stringify({ data: null, error: "An unknown error occurred" })
  }
}

export const renewSubscription = async (subscriptionId?: string) => {
  try {
    const { data: user, error } = await getUserInfo()
    if (!user || error) {
      return JSON.stringify({ data: null, error: "User not found" })
    }
    if (!user.emailVerified) {
      return JSON.stringify({
        data: null,
        error: "Please verify your email to renew",
      })
    }
    let subscription

    if (subscriptionId) {
      subscription = await db.query.subscriptionsTable.findFirst({
        where: and(
          eq(subscriptionsTable.customerId, user.stripeCustomerId),
          eq(subscriptionsTable.subscriptionStatus, "canceled"),
          eq(subscriptionsTable.subscriptionId, subscriptionId),
          isNotNull(subscriptionsTable.canceledAt)
        ),
      })
    } else {
      subscription = await db.query.subscriptionsTable.findFirst({
        where: and(
          eq(subscriptionsTable.customerId, user.stripeCustomerId),
          eq(subscriptionsTable.subscriptionStatus, "canceled"),
          eq(subscriptionsTable.priceId, PRICE_IDS.MONTHLY),
          isNotNull(subscriptionsTable.canceledAt)
        ),
      })
    }
    if (!subscription) {
      return JSON.stringify({ data: null, error: "Subscription not found" })
    }
    const STRIPE_SK = getPrivateEnv("STRIPE_SK")
    if (!STRIPE_SK) {
      return JSON.stringify({
        data: null,
        error: "Stripe Secret Key not found",
      })
    }
    const stripe = new Stripe(STRIPE_SK)
    if (!stripe) {
      return JSON.stringify({
        data: null,
        error: "Failed to create Stripe client",
      })
    }
    const renewedSubscription = await stripe.subscriptions.update(
      subscription.subscriptionId,
      {
        cancel_at_period_end: false,
      }
    )
    return JSON.stringify({ data: renewedSubscription, error: null })
  } catch (error) {
    console.error("Error renewing subscription:", error)
    return JSON.stringify({ data: null, error: error })
  }
}

export const suspendSubscription = async (subscriptionId?: string) => {
  const { data: user, error } = await getUserInfo()
  if (!user || error) {
    return JSON.stringify({ data: null, error: "User not found" })
  }
  if (!user.emailVerified) {
    return JSON.stringify({
      data: null,
      error: "Please verify your email to suspend",
    })
  }
  let subscription

  const STRIPE_SK = getPrivateEnv("STRIPE_SK")
  if (!STRIPE_SK) {
    return JSON.stringify({ data: null, error: "Stripe Secret Key not found" })
  }
  const stripe = new Stripe(STRIPE_SK)
  if (!stripe) {
    return JSON.stringify({
      data: null,
      error: "Failed to create Stripe client",
    })
  }

  if (subscriptionId) {
    subscription = await db.query.subscriptionsTable.findFirst({
      where: and(
        eq(subscriptionsTable.customerId, user.stripeCustomerId),
        eq(subscriptionsTable.subscriptionStatus, "active"),
        eq(subscriptionsTable.subscriptionId, subscriptionId),
        isNull(subscriptionsTable.canceledAt)
      ),
    })
  } else {
    subscription = await db.query.subscriptionsTable.findFirst({
      where: and(
        eq(subscriptionsTable.customerId, user.stripeCustomerId),
        eq(subscriptionsTable.subscriptionStatus, "active"),
        eq(subscriptionsTable.priceId, PRICE_IDS.MONTHLY),
        isNull(subscriptionsTable.canceledAt)
      ),
    })
  }
  if (!subscription) {
    return JSON.stringify({ data: null, error: "Subscription not found" })
  }
  const cancelledSubscription = await stripe.subscriptions.update(
    subscription.subscriptionId,
    {
      cancel_at_period_end: true,
    }
  )
  return JSON.stringify({ data: cancelledSubscription, error: null })
}

export const cancelHourlySubscription = async () => {
  const { data: user, error } = await getUserInfo()
  if (!user || error) {
    return JSON.stringify({ data: null, error: "User not found" })
  }
  if (!user.emailVerified) {
    return JSON.stringify({
      data: null,
      error: "Please verify your email to cancel",
    })
  }
  const STRIPE_SK = getPrivateEnv("STRIPE_SK")
  if (!STRIPE_SK) {
    return JSON.stringify({ data: null, error: "Stripe Secret Key not found" })
  }
  const stripe = new Stripe(STRIPE_SK)
  if (!stripe) {
    return JSON.stringify({
      data: null,
      error: "Failed to create Stripe client",
    })
  }
  const runningAgents = await getUsersRunningAgents(user.id)
  if (runningAgents.error) {
    return JSON.stringify({ data: null, error: runningAgents.error })
  }
  if (runningAgents.data.length > 0) {
    return JSON.stringify({
      data: null,
      error: "Cannot cancel hourly subscription with running agents",
    })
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
    return JSON.stringify({ data: null, error: "Subscription not found" })
  }
  const cancelledSubscription = await stripe.subscriptions.cancel(
    subscription.subscriptionId,
    {
      invoice_now: true,
    }
  )
  return JSON.stringify({ data: cancelledSubscription, error: null })
}
