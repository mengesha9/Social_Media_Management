import { db, eq, usersTable } from "@squib/db"
import { Request, Response } from "express"
import Stripe from "stripe"
import { handleExcessAgents } from "./utils/handleExcessAgents"

export default async function deleteSubscription(req: Request, res: Response) {
  console.log("Deleting subscription :(")
  const { subscription } = req.body as { subscription: Stripe.Subscription }
  const stripeCustomerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id

  try {
    // Update user to free plan and reset agent limit to 1
    const [updatedUser] = await db
      .update(usersTable)
      .set({ 
        plan: "free",
        agentLimit: 1 // Reset to free plan limit
      })
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .returning({ id: usersTable.id, agentLimit: usersTable.agentLimit })

    if (!updatedUser) {
      console.log("Failed to update user on subscription deletion")
      return res.status(404).send({ data: null, error: "User not found" })
    }

    console.log(`Subscription deleted for user ${updatedUser.id}, agent limit reset to ${updatedUser.agentLimit}`)
    
    // Stop excess agents since user is now on free plan (1 agent limit)
    const result = await handleExcessAgents(updatedUser.id, updatedUser.agentLimit)
    if (result.stoppedCount > 0) {
      console.log(`Stopped ${result.stoppedCount} excess agents for user ${updatedUser.id} after subscription cancellation`)
      // TODO: Send notification to user about stopped agents
    }
    
    return res.status(200).send({ data: true, error: null })
  } catch (error) {
    console.error("Error deleting subscription:", error)
    return res.status(500).send({ data: null, error: "Failed to update subscription" })
  }
}
