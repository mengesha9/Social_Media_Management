import { db } from "@/db"
import { subscriptionsTable } from "@/db/schema/stripe/subscriptions-schema"
import { usersTable } from "@/db/schema/user/user-schema"
import { eq, Placeholder, SQL } from "drizzle-orm"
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
        const subscription = event.data.object
        console.log(subscription)
      default:
        console.log(`Unhandled event type ${event.type}`)
    }

    return new Response("Webhook processed successfully", { status: 200 })
  } catch (error) {
    console.error(error)
    return new Response("Error", { status: 500 })
  }
}

const addSubscriptionToDB = async (invoice: Stripe.Invoice) => {
  if (!invoice.customer_email) {
    throw new Error("Customer email not found")
  }

  console.log("This is the invoice", invoice)

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.email, invoice.customer_email),
  })

  if (!user) {
    throw new Error("User not found")
  }

  try {
    await db.insert(subscriptionsTable).values({
      userId: user.id,
      email: invoice.customer_email,
      subscriptionId: invoice.subscription as string,
      customerId: invoice.customer as string,
      subscriptionItemId: invoice.lines.data[0].id as string,
      status: invoice.status as string,
      endAt: new Date(invoice.lines.data[0].period.end * 1000),
    })
  } catch (error) {
    console.error(error)
    throw new Error("Error adding subscription to DB")
  }
}
