import { Router } from "express"
import checkExpiredTrials from "./checkExpiredTrials"
import createSubscription from "./createSubscription"
import deleteSubscription from "./deleteSubscription"
import handlePaymentFailed from "./paymentFailed"
import handlePaymentSucceeded from "./paymentSucceeded"
import handleSubscriptionPaused from "./subscriptionPaused"
import testTrialEnding from "./test-trial-ending"
import handleTrialEnding from "./trialEnding"
import updateSubscription from "./updateSubscription"

const stripeRouter = Router()

// Existing subscription lifecycle handlers
stripeRouter.post("/create", createSubscription)
stripeRouter.post("/update", updateSubscription)
stripeRouter.post("/delete", deleteSubscription)

// New webhook handlers for edge cases
stripeRouter.post("/trial-ending", handleTrialEnding)
stripeRouter.post("/payment-failed", handlePaymentFailed)
stripeRouter.post("/subscription-paused", handleSubscriptionPaused)
stripeRouter.post("/payment-succeeded", handlePaymentSucceeded)

// Test endpoint (only for development)
if (process.env.NODE_ENV !== "production") {
  stripeRouter.get("/test-trial-ending", testTrialEnding)
}

// Scheduled task endpoints - should be called periodically
stripeRouter.post("/check-expired-trials", checkExpiredTrials)

export default stripeRouter
