// This is a handler for the stripe webhook
// it handles a sort of "soft cancel" for a subscription:
// - additional agent cancel
// - monthly cancel

import { db, subscriptionsTable, usersTable } from "@squib/db"
import Stripe from "stripe"
import { and, eq, isNull } from "drizzle-orm"

const STRIPE_SK = process.env.STRIPE_SK
const HOURLY_PRICE_ID = process.env.HOURLY_PRICE_ID
const MONTHLY_PRICE_ID = process.env.MONTHLY_PRICE_ID
const ADDITIONAL_AGENT_PRICE_ID = process.env.ADDITIONAL_AGENT_PRICE_ID

if (!STRIPE_SK) {
  throw new Error("STRIPE_SECRET_KEY is not set")
}

if (!HOURLY_PRICE_ID || !MONTHLY_PRICE_ID || !ADDITIONAL_AGENT_PRICE_ID) {
  throw new Error("PRICE_IDS are not set")
}

const stripe = new Stripe(STRIPE_SK as string, {
  apiVersion: "2025-02-24.acacia",
})

export const suspendSubscription = async (
  subscription: Stripe.Subscription
) => {
  switch (subscription.items.data[0].price.id) {
    case MONTHLY_PRICE_ID:
      console.log("suspending monthly subscription")
      return await suspendMonthlySubscription(subscription)
    case ADDITIONAL_AGENT_PRICE_ID:
      console.log("suspending additional agent subscription")
      return await suspendAdditionalAgentSubscription(subscription)
    default:
      console.log(
        "Unknown subscription type",
        subscription.items.data[0].price.id
      )
      return { data: null, error: "Unknown subscription type" }
  }
}

const suspendMonthlySubscription = async (
  subscription: Stripe.Subscription
) => {
  let stripeCustomerId = subscription.customer

  if (typeof stripeCustomerId === "object") {
    stripeCustomerId = stripeCustomerId.id
  }

  // stripe is already so slow, so im using a drizzle select to speed up maybe like 2ms
  const [user] = await db
    .select({
      id: usersTable.id,
      agentLimit: usersTable.agentLimit,
      plan: usersTable.plan,
    })
    .from(usersTable)
    .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
    .limit(1)

  if (!user) {
    return { data: null, error: "User not found in database" }
  }

  if (user.plan !== "monthly") {
    return { data: null, error: "User is not on the monthly plan" }
  }

  // check if user is subscribed to any additional agents
  try {
    const additionalAgentSubscriptions = await db
      .select({
        id: subscriptionsTable.subscriptionId,
      })
      .from(subscriptionsTable)
      .where(
        and(
          eq(subscriptionsTable.userId, user.id),
          eq(subscriptionsTable.priceId, ADDITIONAL_AGENT_PRICE_ID),
          eq(subscriptionsTable.subscriptionStatus, "active"),
          isNull(subscriptionsTable.canceledAt)
        )
      )

    if (additionalAgentSubscriptions.length > 0) {
      // cancel the additional agent subscriptions with stripe and let webhook handle the rest
      for (const subscription of additionalAgentSubscriptions) {
        try {
          await stripe.subscriptions.update(subscription.id, {
            cancel_at_period_end: true,
          })
        } catch (error) {
          console.error(
            "Error suspending additional agent subscription, but continuing:",
            error
          )
        }
      }
    }
  } catch (error) {
    console.error("Error suspending additional agent subscription:", error)
    return {
      data: null,
      error: "Error suspending additional agent subscription",
    }
  }

  try {
    await db
      .update(subscriptionsTable)
      .set({
        subscriptionStatus: "canceled",
        canceledAt: new Date(),
        periodEnd: new Date(subscription.current_period_end * 1000),
      })
      .where(eq(subscriptionsTable.subscriptionId, subscription.id))
  } catch (error) {
    console.error("Error suspending monthly subscription:", error)
    return { data: null, error: "Error suspending monthly subscription" }
  }
  return { data: true, error: null }
}

const suspendAdditionalAgentSubscription = async (
  subscription: Stripe.Subscription
) => {
  try {
    await db
      .update(subscriptionsTable)
      .set({
        subscriptionStatus: "canceled",
        canceledAt: new Date(),
        periodEnd: new Date(subscription.current_period_end * 1000),
      })
      .where(eq(subscriptionsTable.subscriptionId, subscription.id))
  } catch (error) {
    console.error("Error suspending additional agent subscription:", error)
    return {
      data: null,
      error: "Error suspending additional agent subscription",
    }
  }
  return { data: true, error: null }
}
