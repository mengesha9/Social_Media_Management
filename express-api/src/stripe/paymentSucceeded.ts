import { db, eq, usersTable } from "@squib/db"
import { Request, Response } from "express"
import Stripe from "stripe"
import { sendPurchaseConfirmationEmail } from "./utils/sendSubscriptionEmails"
import { paymentSucceededSchema, PaymentSucceededPayload } from "./schemas/webhook-schemas"
import { TEST_MODE_CONFIG } from "./utils/testModeConfig"

export default async function handlePaymentSucceeded(req: Request, res: Response) {
  console.log("Payment succeeded notification received")
  
  // Validate request body
  const parseResult = paymentSucceededSchema.safeParse(req.body)
  if (!parseResult.success) {
    console.error("Invalid payment succeeded payload:", parseResult.error.errors)
    return res.status(400).send({ data: null, error: "Invalid payload" })
  }
  
  const { invoice, eventType } = parseResult.data
  
  const stripeCustomerId =
    typeof invoice.customer === "string"
      ? invoice.customer
      : invoice.customer?.id

  if (!stripeCustomerId) {
    console.log("No customer ID found in invoice")
    return res.status(400).send({ data: null, error: "No customer ID found" })
  }

  try {
    // Get user info from the database
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.stripeCustomerId, stripeCustomerId),
    })

    if (!user) {
      console.log("User not found for payment succeeded notification")
      // In test mode, just acknowledge the webhook
      if (TEST_MODE_CONFIG.enableTestMode) {
        console.log("Test mode - acknowledging webhook without user")
        return res.status(200).send({ data: true, error: null })
      }
      return res.status(404).send({ data: null, error: "User not found" })
    }

    // Skip email for trial invoices (zero amount)
    if (invoice.total === 0) {
      console.log("Skipping email for zero-amount trial invoice")
      return res.status(200).send({ data: true, error: null })
    }

    // Skip email for the first payment after trial (subscription creation is already handled)
    if (invoice.billing_reason === "subscription_create") {
      console.log("Skipping email for subscription creation (handled elsewhere)")
      return res.status(200).send({ data: true, error: null })
    }

    // Send payment confirmation email for recurring payments
    try {
      const invoicePdfUrl = invoice.invoice_pdf || undefined
      console.log(`Sending payment confirmation email to user ${user.id}`)
      const emailResult = await sendPurchaseConfirmationEmail(user.id, invoicePdfUrl)
      if (!emailResult.success) {
        console.error("Failed to send payment confirmation email:", emailResult.error)
      }
    } catch (emailError) {
      console.error("Error sending payment confirmation email:", emailError)
      // Don't fail the webhook if email sending fails
    }

    return res.status(200).send({ data: true, error: null })
  } catch (error) {
    console.error("Error handling payment succeeded:", error)
    return res.status(500).send({ data: null, error: "Internal server error" })
  }
}