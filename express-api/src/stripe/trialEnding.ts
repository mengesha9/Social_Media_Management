import { db, eq, usersTable } from "@squib/db"
import { Request, Response } from "express"
import Stripe from "stripe"
import createClient from "../utils/createClient"
import { trialEndingSchema, TrialEndingPayload } from "./schemas/webhook-schemas"
import logger from "@squib/logger"

export default async function handleTrialEnding(req: Request, res: Response) {
  // Validate request body
  const parseResult = trialEndingSchema.safeParse(req.body)
  if (!parseResult.success) {
    logger.error("Invalid trial ending payload:", parseResult.error.errors)
    return res.status(400).send({ data: null, error: "Invalid payload" })
  }
  
  const { subscription, eventType } = parseResult.data
  
  const stripeCustomerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id

  try {
    // Get user info from the correct table
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.stripeCustomerId, stripeCustomerId),
    })

    if (!user) {
      return res.status(404).send({ data: null, error: "User not found" })
    }

    // TODO: Send email notification to user about trial ending
    // This is where you would integrate with your email service

    // You could also update user metadata to track that notification was sent
    const supabase = createClient()
    await supabase.auth.admin.updateUserById(user.id, {
      user_metadata: { 
        trial_ending_notification_sent: new Date().toISOString() 
      },
    })

    return res.status(200).send({ data: true, error: null })
  } catch (error) {
    logger.error("Error handling trial ending:", error)
    return res.status(500).send({ data: null, error: "Internal server error" })
  }
}