//
// This is a handler for the stripe webhook
// it handles either a user outright cancelling a subscription or a suspended subscription ending:
// - hourly cancel
// - monthly expired
// - additional agent expired

import { db, subscriptionsTable, usersTable } from "@squib/db"
import Stripe from "stripe"
import { and, eq } from "drizzle-orm"

const HOURLY_PRICE_ID = process.env.HOURLY_PRICE_ID
const MONTHLY_PRICE_ID = process.env.MONTHLY_PRICE_ID
const ADDITIONAL_AGENT_PRICE_ID = process.env.ADDITIONAL_AGENT_PRICE_ID

if (!HOURLY_PRICE_ID || !MONTHLY_PRICE_ID || !ADDITIONAL_AGENT_PRICE_ID) {
  throw new Error("PRICE_IDS are not set")
}

export const deleteSubscription = async (subscription: Stripe.Subscription) => {
  switch (subscription.items.data[0].price.id) {
    case HOURLY_PRICE_ID:
      console.log("Deleting hourly subscription")
      return await deleteHourlySubscription(subscription)
    case MONTHLY_PRICE_ID:
      console.log("Deleting monthly subscription")
      return await deleteMonthlySubscription(subscription)
    case ADDITIONAL_AGENT_PRICE_ID:
      console.log("Deleting additional agent subscription")
      return await deleteAdditionalAgent(subscription)
    default:
      console.log(
        "Unknown subscription type",
        subscription.items.data[0].price.id
      )
      return { data: null, error: "Unknown subscription type" }
  }
}

const deleteHourlySubscription = async (subscription: Stripe.Subscription) => {
  let stripeCustomerId = subscription.customer

  if (typeof stripeCustomerId === "object") {
    stripeCustomerId = stripeCustomerId.id
  }

  // TODO: stop any running agents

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

  try {
    await db.transaction(async (tx) => {
      await tx
        .delete(subscriptionsTable)
        .where(
          and(
            eq(subscriptionsTable.subscriptionId, subscription.id),
            eq(subscriptionsTable.priceId, HOURLY_PRICE_ID),
            eq(subscriptionsTable.subscriptionStatus, "active"),
            eq(subscriptionsTable.userId, user.id)
          )
        )

      await tx
        .update(usersTable)
        .set({ plan: "free" })
        .where(eq(usersTable.id, user.id))
    })
    return { data: null, error: null }
  } catch (error) {
    console.error("Error deleting hourly subscription:", error)
    return { data: null, error: "Error deleting hourly subscription" }
  }
}

const deleteMonthlySubscription = async (subscription: Stripe.Subscription) => {
  let stripeCustomerId = subscription.customer

  if (typeof stripeCustomerId === "object") {
    stripeCustomerId = stripeCustomerId.id
  }

  // TODO: stop any running agents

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
    return { data: null, error: "User was not on the monthly plan" }
  }

  try {
    await db.transaction(async (tx) => {
      await tx
        .delete(subscriptionsTable)
        .where(
          and(
            eq(subscriptionsTable.subscriptionId, subscription.id),
            eq(subscriptionsTable.priceId, MONTHLY_PRICE_ID),
            eq(subscriptionsTable.subscriptionStatus, "canceled"),
            eq(subscriptionsTable.userId, user.id)
          )
        )

      await tx
        .update(usersTable)
        .set({ plan: "free" })
        .where(eq(usersTable.id, user.id))
    })
    return { data: null, error: null }
  } catch (error) {
    console.error("Error deleting monthly subscription:", error)
    return { data: null, error: "Error deleting monthly subscription" }
  }
}

const deleteAdditionalAgent = async (subscription: Stripe.Subscription) => {
  let stripeCustomerId = subscription.customer

  if (typeof stripeCustomerId === "object") {
    stripeCustomerId = stripeCustomerId.id
  }

  // TODO: stop any running agents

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

  try {
    await db.transaction(async (tx) => {
      await tx
        .delete(subscriptionsTable)
        .where(
          and(
            eq(subscriptionsTable.subscriptionId, subscription.id),
            eq(subscriptionsTable.priceId, ADDITIONAL_AGENT_PRICE_ID),
            eq(subscriptionsTable.subscriptionStatus, "canceled"),
            eq(subscriptionsTable.userId, user.id)
          )
        )

      await tx
        .update(usersTable)
        .set({ agentLimit: user.agentLimit > 1 ? user.agentLimit - 1 : 1 })
        .where(eq(usersTable.id, user.id))
    })
    return { data: null, error: null }
  } catch (error) {
    console.error("Error deleting additional agent subscription:", error)
    return { data: null, error: "Error deleting additional agent subscription" }
  }
}
