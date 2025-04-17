//
// This is a handler for the stripe webhook
// it handles creating new subscriptions and upgrading existing ones:
// - free -> hourly
// - free -> monthly
// - hourly -> monthly
// - + additional agent

import { db, subscriptionsTable, usersTable } from "@squib/db"
import Stripe from "stripe"
import { eq, and, isNull } from "drizzle-orm"

const STRIPE_SK = process.env.STRIPE_SK
const HOURLY_PRICE_ID = process.env.HOURLY_PRICE_ID
const MONTHLY_PRICE_ID = process.env.MONTHLY_PRICE_ID
const ADDITIONAL_AGENT_PRICE_ID = process.env.ADDITIONAL_AGENT_PRICE_ID

if (!HOURLY_PRICE_ID || !MONTHLY_PRICE_ID || !ADDITIONAL_AGENT_PRICE_ID) {
  throw new Error("PRICE_IDS are not set")
}

if (!STRIPE_SK) {
  throw new Error("STRIPE_SECRET_KEY is not set")
}

const stripe = new Stripe(STRIPE_SK || "", {
  // apiVersion: "2025-03-31.basil",
  apiVersion: "2025-02-24.acacia",
})

export const createSubscription = async (subscription: Stripe.Subscription) => {
  switch (subscription.items.data[0].price.id) {
    case HOURLY_PRICE_ID:
      console.log("Creating hourly subscription")
      return await createHourlySubscription(subscription)
    case MONTHLY_PRICE_ID:
      console.log("Creating monthly subscription")
      return await createMonthlySubscription(subscription)
    case ADDITIONAL_AGENT_PRICE_ID:
      console.log("Creating additional agent subscription")
      return await addAdditionalAgent(subscription)
    default:
      console.log(
        "Unknown subscription type",
        subscription.items.data[0].price.id
      )
      return { data: null, error: "Unknown subscription type" }
  }
}

const addAdditionalAgent = async (subscription: Stripe.Subscription) => {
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

  let productId = subscription.items.data[0].price.product

  if (typeof productId === "object") {
    productId = productId.id
  }

  try {
    await db.transaction(async (tx) => {
      await Promise.all([
        tx.insert(subscriptionsTable).values({
          userId: user.id,
          subscriptionId: subscription.id,
          customerId: stripeCustomerId,
          itemId: productId,
          priceId: subscription.items.data[0].price.id,
          paymentStatus: "paid",
          subscriptionStatus: "active",
          periodEnd: new Date(subscription.current_period_end * 1000),
          minutesUsed: 0,
        }),
        tx
          .update(usersTable)
          .set({
            agentLimit: user.agentLimit + 1,
          })
          .where(eq(usersTable.id, user.id)),
      ])
    })
  } catch (error) {
    console.error(error)
    return { data: null, error: "Error creating subscription in database" }
  }

  return { data: null, error: null }
}

const createHourlySubscription = async (subscription: Stripe.Subscription) => {
  // an hourly subscription can only be created by a free user
  // so we will skip the current subscription check

  // first get the user id from the subscription
  let stripeCustomerId = subscription.customer

  if (typeof stripeCustomerId === "object") {
    console.log("stripeCustomerId is an object", stripeCustomerId)
    stripeCustomerId = stripeCustomerId.id
  }

  // stripe is already so slow, so im using a drizzle select to speed up maybe like 2ms
  let user
  try {
    ;[user] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .limit(1)
  } catch (error) {
    console.log("On failiure, we had url", process.env.DATABASE_URL)
    console.error("Error getting user", error)
    return { data: null, error: "Error creating subscription in database" }
  }

  if (!user) {
    return {
      data: null,
      error: `User not found in database: ${stripeCustomerId}`,
    }
  }

  let productId = subscription.items.data[0].price.product

  if (typeof productId === "object") {
    productId = productId.id
  }

  // now add subscription to db
  try {
    await db.transaction(async (tx) => {
      await Promise.all([
        tx.insert(subscriptionsTable).values({
          userId: user.id,
          subscriptionId: subscription.id,
          customerId: stripeCustomerId,
          itemId: productId,
          priceId: subscription.items.data[0].price.id,
          paymentStatus: "paid",
          subscriptionStatus: "active",
          periodEnd: new Date(subscription.current_period_end * 1000),
          minutesUsed: 0,
        }),
        tx
          .update(usersTable)
          .set({
            plan: "hourly",
            agentLimit: 1,
          })
          .where(eq(usersTable.id, user.id)),
      ])
    })
  } catch (error) {
    console.log("On failiure, we had url", process.env.DATABASE_URL)
    console.error("Error creating hourly subscription", error)
    return { data: null, error: "Error creating subscription in database" }
  }

  return { data: null, error: null }
}

const createMonthlySubscription = async (subscription: Stripe.Subscription) => {
  let stripeCustomerId = subscription.customer

  if (typeof stripeCustomerId === "object") {
    stripeCustomerId = stripeCustomerId.id
  }

  // stripe is already so slow, so im using a drizzle select to speed up maybe like 2ms
  const [user] = await db
    .select({ id: usersTable.id, plan: usersTable.plan })
    .from(usersTable)
    .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
    .limit(1)

  if (!user) {
    return { data: null, error: "User not found in database" }
  }

  let productId = subscription.items.data[0].price.product

  if (typeof productId === "object") {
    productId = productId.id
  }

  // if the user is upgrading, we need to cancel the old subscription
  if (user.plan === "hourly") {
    // we are doing it differently here, it is slower, but we now avoid a race condition
    // where the user is upgraded to monthly before the old subscription is canceled,
    // so when the webhook would handle the cancel, it could set the user back to hourly
    const [oldSubscription] = await db
      .select()
      .from(subscriptionsTable)
      .where(
        and(
          eq(subscriptionsTable.userId, user.id),
          eq(subscriptionsTable.priceId, HOURLY_PRICE_ID),
          eq(subscriptionsTable.subscriptionStatus, "active"),
          isNull(subscriptionsTable.canceledAt)
        )
      )

    if (oldSubscription) {
      // create a final invoice for the usage
      const invoiceParams = {
        customer: stripeCustomerId,
        subscription: oldSubscription.subscriptionId,
        auto_advance: true,
      } satisfies Stripe.InvoiceCreateParams

      try {
        await stripe.invoices.create(invoiceParams)
        await stripe.subscriptions.cancel(oldSubscription.subscriptionId)
      } catch (error) {
        console.error(
          "Error creating final invoice, and canceling old subscription, but will continue anyways",
          error
        )
      }
      // if those went through, we need to wait until the users plan is updated to free
      // so we will check once every 2 seconds until the db is updated
      const checkInterval = 2000
      const maxChecks = 100
      let checks = 0
      let userCheck = user
      while (userCheck.plan !== "free" && checks < maxChecks) {
        await new Promise((resolve) => setTimeout(resolve, checkInterval))
        const [updatedUser] = await db
          .select({ id: usersTable.id, plan: usersTable.plan })
          .from(usersTable)
          .where(eq(usersTable.id, user.id))
          .limit(1)
        userCheck = updatedUser
        checks++
      }
      if (checks >= maxChecks) {
        console.error(
          "User plan never updated to free, trying to cancel subscription one more time, otherwise continuing"
        )
        await stripe.subscriptions.cancel(subscription.id)
      }
    }
  }

  try {
    await db.transaction(async (tx) => {
      await Promise.all([
        tx.insert(subscriptionsTable).values({
          userId: user.id,
          subscriptionId: subscription.id,
          customerId: stripeCustomerId,
          itemId: productId,
          priceId: subscription.items.data[0].price.id,
          paymentStatus: "paid",
          subscriptionStatus: "active",
          periodEnd: new Date(subscription.current_period_end * 1000),
          minutesUsed: 0,
        }),
        tx
          .update(usersTable)
          .set({
            plan: "monthly",
            agentLimit: 1,
          })
          .where(eq(usersTable.id, user.id)),
      ])
    })
  } catch (error) {
    console.error(error)
    return { data: null, error: "Error creating subscription in database" }
  }

  return { data: null, error: null }
}
