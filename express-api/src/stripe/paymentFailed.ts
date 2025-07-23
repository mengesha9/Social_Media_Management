import { db, eq, usersTable } from "@squib/db"
import { Request, Response } from "express"
import Stripe from "stripe"
import createClient from "../utils/createClient"
import { paymentFailedSchema, PaymentFailedPayload } from "./schemas/webhook-schemas"
import { TEST_MODE_CONFIG } from "./utils/testModeConfig"
import logger from "@squib/logger"

export default async function handlePaymentFailed(req: Request, res: Response) {
  // Validate request body
  const parseResult = paymentFailedSchema.safeParse(req.body)
  if (!parseResult.success) {
    logger.error("Invalid payment failed payload:", parseResult.error.errors)
    return res.status(400).send({ data: null, error: "Invalid payload" })
  }
  
  const { invoice, eventType } = parseResult.data
  
  const stripeCustomerId =
    typeof invoice.customer === "string"
      ? invoice.customer
      : invoice.customer?.id

  if (!stripeCustomerId) {
    return res.status(400).send({ data: null, error: "No customer ID found" })
  }

  try {
    // Get user info from the correct table
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.stripeCustomerId, stripeCustomerId),
    })

    if (!user) {
      // In test mode, just acknowledge the webhook
      if (TEST_MODE_CONFIG.enableTestMode) {
        return res.status(200).send({ data: true, error: null })
      }
      return res.status(404).send({ data: null, error: "User not found" })
    }
    
    // Check attempt count - Stripe typically retries 4 times over ~21 days
    const attemptCount = invoice.attempt_count || 0
    
    if (attemptCount >= 3) {
      // After 3 attempts, consider downgrading or suspending
      
      // Update user metadata to track payment issues
      const supabase = createClient()
      await supabase.auth.admin.updateUserById(user.id, {
        user_metadata: { 
          payment_failed_count: attemptCount,
          last_payment_failure: new Date().toISOString()
        },
      })
    }

    // TODO: Send email notification to user about payment failure
    // Include update payment method link
    
    return res.status(200).send({ data: true, error: null })
  } catch (error) {
    logger.error("Error handling payment failure:", error)
    return res.status(500).send({ data: null, error: "Internal server error" })
  }
}