import express from "express"
import Stripe from "stripe"
import { createSubscription } from "../stripe/createSubscription"
import { deleteSubscription } from "../stripe/deleteSubscription"
import { suspendSubscription } from "../stripe/suspendSubscription"
import { renewSubscription } from "../stripe/renewSubscription"

const router = express.Router()

const endpointSecret = process.env.STRIPE_ENDPOINT_SECRET
const STRIPE_SK = process.env.STRIPE_SK

if (!endpointSecret) {
  throw new Error("STRIPE_ENDPOINT_SECRET is not set")
}

if (!STRIPE_SK) {
  throw new Error("STRIPE_SK is not set")
}

// Initialize Stripe with your secret key
const stripe = new Stripe(STRIPE_SK, {
  // apiVersion: "2025-03-31.basil",
  // not sure why this is making me use the old, im on stripe 18.0.0, so it should want march, but it doesn't ig
  apiVersion: "2025-02-24.acacia",
})

// Webhook handler
router.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const sig = req.headers["stripe-signature"]

    if (!sig) {
      return res.status(400).send("Missing stripe signature")
    }

    let event: Stripe.Event

    try {
      event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret)
    } catch (err) {
      console.error("Webhook signature verification failed:", err)
      return res.status(400).send("Webhook signature verification failed")
    }

    // Handle different event types
    switch (event.type) {
      case "customer.subscription.created":
        await createSubscription(event.data.object as Stripe.Subscription)
        break
      case "customer.subscription.updated":
        if (event.data.object.cancel_at_period_end) {
          await suspendSubscription(event.data.object as Stripe.Subscription)
        } else {
          await renewSubscription(event.data.object as Stripe.Subscription)
        }
        break
      case "customer.subscription.deleted":
        await deleteSubscription(event.data.object as Stripe.Subscription)
        break
      default:
        console.log(`Unhandled event type: ${event.type}`)
    }

    res.json({ received: true })
  }
)

export default router
