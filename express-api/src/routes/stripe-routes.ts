import express from "express"
import Stripe from "stripe"
import { createSubscription } from "../stripe/createSubscription"
import { deleteSubscription } from "../stripe/deleteSubscription"
import { suspendSubscription } from "../stripe/suspendSubscription"
import { renewSubscription } from "../stripe/renewSubscription"

const router = express.Router()

// Webhook handler
router.post("/webhook", async (req, res) => {
  console.log("Received webhook request")
  console.log("Request headers:", req.headers)
  console.log("Request body:", req.body)

  const { type, data } = req.body

  console.log("Processing stripe webhook", type)

  if (!type || !data) {
    console.log("Invalid event format received")
    return res.status(400).json({ error: "Invalid event format" })
  }

  let result = {} as { data: any; error: string | null }

  // Handle different event types
  switch (type) {
    case "customer.subscription.created":
      result = await createSubscription(data.object as Stripe.Subscription)
      break
    case "customer.subscription.updated":
      if (data.object.cancel_at_period_end) {
        result = await suspendSubscription(data.object as Stripe.Subscription)
      } else {
        result = await renewSubscription(data.object as Stripe.Subscription)
      }
      break
    case "customer.subscription.deleted":
      result = await deleteSubscription(data.object as Stripe.Subscription)
      break
    default:
      result = { data: true, error: null }
      console.log(`Unhandled event type: ${type}`)
  }

  if (result.error) {
    console.error("Error in stripe webhook", result.error)
    res.status(500).json({ error: result.error })
  } else {
    console.log("Stripe webhook processed successfully")
    res.json({ received: true })
  }
})

export default router
