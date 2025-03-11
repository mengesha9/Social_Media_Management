import { db } from "@/db"
import { subscriptionsTable } from "@/db/schema/stripe/subscriptions-schema"
import { usersTable } from "@/db/schema/user/user-schema"
import { eq } from "drizzle-orm"
import { headers } from "next/headers"
import { buffer } from "node:stream/consumers"
import Stripe from "stripe"

const endpointSecret = process.env.STRIPE_ENDPOINT_SECRET!
const stripeSk = process.env.STRIPE_SK!

if (!stripeSk || !endpointSecret) {
  throw new Error("Stripe secret or webhook secret not found")
}

const stripe = new Stripe(stripeSk)

export async function POST(req: any) {
  const rawBody = await buffer(req.body)
  const headersList = await headers()

  try {
    const sig = headersList.get("stripe-signature")
    let event: Stripe.Event

    if (!sig) {
      return new Response("No signature", { status: 400 })
    }

    try {
      event = stripe.webhooks.constructEvent(rawBody, sig, endpointSecret)
    } catch (err) {
      return new Response(`Webhook Error: ${err}`, { status: 400 })
    }

    switch (event.type) {
      case "invoice.payment_succeeded":
        const invoice = event.data.object
        addSubscriptionToDB(invoice)
      case "customer.subscription.deleted":
        const subscription = event.data.object as Stripe.Subscription
        handleCancelSubscription(subscription)
      default:
        console.log(`Unhandled event type ${event.type}`)
    }

    return new Response("Webhook processed successfully", { status: 200 })
  } catch (error) {
    console.error(error)
    return new Response("Error", { status: 500 })
  }
}

const handleCancelSubscription = async (subscription: Stripe.Subscription) => {
  const subscriptionId = subscription.id
  const subscriptionDb = await db.query.subscriptionsTable.findFirst({
    where: eq(subscriptionsTable.subscriptionId, subscriptionId),
  })
  if (!subscriptionDb) {
    console.log("Subscription not found")
    throw new Error("Subscription not found")
  }
  const userId = subscriptionDb.userId
  await db
    .delete(subscriptionsTable)
    .where(eq(subscriptionsTable.subscriptionId, subscriptionId))
  await db
    .update(usersTable)
    .set({
      plan: "free",
      stripeSubscriptionId: null,
    })
    .where(eq(usersTable.id, userId))
}

const addSubscriptionToDB = async (invoice: Stripe.Invoice) => {
  if (!invoice.customer_email) {
    console.log("Customer email not found")
    throw new Error("Customer email not found")
  }

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.email, invoice.customer_email),
  })

  if (!user) {
    console.log("User not found")
    throw new Error("User not found")
  }

  try {
    const [subscription] = await db
      .insert(subscriptionsTable)
      .values({
        userId: user.id,
        email: invoice.customer_email,
        subscriptionId: invoice.subscription as string,
        customerId: invoice.customer as string,
        subscriptionItemId: invoice.lines.data[0].id as string,
        status: invoice.status as string,
        endAt: new Date(invoice.lines.data[0].period.end * 1000),
        hoursUsed: invoice.lines.data[0].quantity as number,
      })
      .returning({ id: subscriptionsTable.id })

    console.log(invoice.lines.data[0].price!.id)

    await db
      .update(usersTable)
      .set({
        plan:
          invoice.lines.data[0].price!.id === "price_1QpI9kFfI2kt71w5oQnT28Gp"
            ? "monthly"
            : "hourly",
        stripeSubscriptionId: invoice.subscription as string,
      })
      .where(eq(usersTable.id, user.id))

    return subscription.id
  } catch (error) {
    console.error(error)
    throw new Error("Error adding subscription to DB")
  }
}
