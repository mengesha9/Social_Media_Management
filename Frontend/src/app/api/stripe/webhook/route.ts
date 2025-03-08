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
        console.log(invoice)
      case "customer.subscription.deleted":
        break
      default:
        console.log(`Unhandled event type ${event.type}`)
    }

    return new Response("Webhook processed successfully", { status: 200 })
  } catch (error) {
    console.error(error)
    return new Response("Error", { status: 500 })
  }
}
