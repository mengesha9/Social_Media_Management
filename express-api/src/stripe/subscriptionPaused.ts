import { db, eq, usersTable } from "@squib/db"
import { Request, Response } from "express"
import Stripe from "stripe"
import { subscriptionPausedSchema, SubscriptionPausedPayload } from "./schemas/webhook-schemas"
import logger from "@squib/logger"

export default async function handleSubscriptionPaused(req: Request, res: Response) {
  // Validate request body
  const parseResult = subscriptionPausedSchema.safeParse(req.body)
  if (!parseResult.success) {
    logger.error("Invalid subscription paused payload:", parseResult.error.errors)
    return res.status(400).send({ data: null, error: "Invalid payload" })
  }
  
  const { subscription } = parseResult.data
  
  const stripeCustomerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer?.id

  if (!stripeCustomerId) {
    return res.status(400).send({ data: null, error: "No customer ID found" })
  }

  try {
    // When subscription is paused, temporarily set user to free plan
    // but keep track that they're in a paused state
    const [updatedUser] = await db
      .update(usersTable)
      .set({ 
        plan: "free",
        // Keep their previous agent limit so we can restore it
        // when payment succeeds
      })
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .returning({ id: usersTable.id, email: usersTable.email })

    if (!updatedUser) {
      logger.error("Failed to update user on subscription pause")
      return res.status(404).send({ data: null, error: "User not found" })
    }
    
    // TODO: Send email notification about account suspension
    // TODO: Consider stopping active agents to prevent resource usage
    
    return res.status(200).send({ data: true, error: null })
  } catch (error) {
    logger.error("Error handling subscription pause:", error)
    return res.status(500).send({ data: null, error: "Internal server error" })
  }
}