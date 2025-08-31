import { Router } from "express"
import deleteSubscription from "./deleteSubscription"
import updateSubscription from "./updateSubscription"
import createSubscription from "./createSubscription"
import handleTrialEnding from "./trialEnding"
import handlePaymentFailed from "./paymentFailed"
import handleSubscriptionPaused from "./subscriptionPaused"
import handlePaymentSucceeded from "./paymentSucceeded"
import testTrialEnding from "./test-trial-ending"
import checkExpiredTrials from "./checkExpiredTrials"
import enforceAgentLimits from "./enforceAgentLimits"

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
stripeRouter.post("/enforce-agent-limits", enforceAgentLimits)

export default stripeRouter
