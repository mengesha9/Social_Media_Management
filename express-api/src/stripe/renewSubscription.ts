// This is a handler for the stripe webhook
// it handles renewal of a suspended subscription:
// - monthly renewed
// - additional agent renewed

import { db, subscriptionsTable } from "@squib/db"
import Stripe from "stripe"
import { eq } from "drizzle-orm"

const MONTHLY_PRICE_ID = process.env.MONTHLY_PRICE_ID
const ADDITIONAL_AGENT_PRICE_ID = process.env.ADDITIONAL_AGENT_PRICE_ID

if (!MONTHLY_PRICE_ID || !ADDITIONAL_AGENT_PRICE_ID) {
  throw new Error("PRICE_IDS are not set")
}

export const renewSubscription = async (subscription: Stripe.Subscription) => {
  switch (subscription.items.data[0].price.id) {
    case MONTHLY_PRICE_ID:
      console.log("renewing monthly subscription")
      return await renewMonthlySubscription(subscription)
    case ADDITIONAL_AGENT_PRICE_ID:
      console.log("renewing additional agent subscription")
      return await renewAdditionalAgentSubscription(subscription)
    default:
      console.log(
        "Unknown subscription type",
        subscription.items.data[0].price.id
      )
      return { data: null, error: "Unknown subscription type" }
  }
}

const renewMonthlySubscription = async (subscription: Stripe.Subscription) => {
  try {
    await db
      .update(subscriptionsTable)
      .set({
        subscriptionStatus: "active",
        periodEnd: new Date(subscription.current_period_end * 1000),
        canceledAt: null,
      })
      .where(eq(subscriptionsTable.subscriptionId, subscription.id))
    return { data: null, error: null }
  } catch (error) {
    console.error("Error renewing monthly subscription:", error)
    return { data: null, error: "Error renewing monthly subscription" }
  }
}

const renewAdditionalAgentSubscription = async (
  subscription: Stripe.Subscription
) => {
  try {
    await db
      .update(subscriptionsTable)
      .set({
        subscriptionStatus: "active",
        periodEnd: new Date(subscription.current_period_end * 1000),
        canceledAt: null,
      })
      .where(eq(subscriptionsTable.subscriptionId, subscription.id))
    return { data: null, error: null }
  } catch (error) {
    console.error("Error renewing additional agent subscription:", error)
    return { data: null, error: "Error renewing additional agent subscription" }
  }
}
