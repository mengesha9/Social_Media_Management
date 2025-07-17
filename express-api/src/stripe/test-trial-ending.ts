import { Request, Response } from "express"
import handleTrialEnding from "./trialEnding"
import Stripe from "stripe"

export default async function testTrialEnding(req: Request, res: Response) {
  console.log("TEST: Simulating trial ending webhook")
  
  // Get the user's stripe customer ID from query params
  const { customerId } = req.query as { customerId?: string }
  
  if (!customerId) {
    return res.status(400).send({ 
      error: "Please provide customerId as query parameter" 
    })
  }

  // Create a mock Stripe subscription object that mimics what Stripe sends
  const mockSubscription: Partial<Stripe.Subscription> = {
    id: "sub_test_" + Date.now(),
    customer: customerId,
    status: "trialing",
    trial_end: Math.floor(Date.now() / 1000) + (3 * 24 * 60 * 60), // 3 days from now
    current_period_end: Math.floor(Date.now() / 1000) + (3 * 24 * 60 * 60),
    cancel_at_period_end: false,
  }

  // Create the request body that matches what the webhook handler expects
  const mockReq = {
    ...req,
    body: {
      subscription: mockSubscription,
      eventType: "customer.subscription.trial_will_end"
    }
  }

  // Call the actual trial ending handler
  return handleTrialEnding(mockReq as Request, res)
}