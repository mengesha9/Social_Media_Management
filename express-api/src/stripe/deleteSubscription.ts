import { db, eq, usersTable, agentsTable } from "@squib/db"
import { Request, Response } from "express"
import Stripe from "stripe"
import { handleExcessAgents, stopAllRunningAgents } from "./utils/handleExcessAgents"
import logger from "@squib/logger"

const additionalAgentPriceId = process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID

export default async function deleteSubscription(req: Request, res: Response) {
  const { subscription } = req.body as { subscription: Stripe.Subscription }
  const stripeCustomerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id

  try {
    // Check if this is an additional agent subscription being cancelled
    const priceId = subscription.items.data[0]?.price.id
    if (priceId === additionalAgentPriceId) {
      logger.info("Cancelling additional agent subscription")
      
      // Get current user
      const [user] = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
        .limit(1)

      if (!user) {
        logger.warn("User not found for stripe customer: ", stripeCustomerId)
        return res.status(404).send({ data: null, error: "User not found" })
      }

      // Decrease concurrent agent limit but keep it at minimum of 1
      const newLimit = Math.max(1, user.concurrentAgentLimit - 1)
      
      const [updatedUser] = await db
        .update(usersTable)
        .set({ concurrentAgentLimit: newLimit })
        .where(eq(usersTable.id, user.id))
        .returning({ id: usersTable.id, concurrentAgentLimit: usersTable.concurrentAgentLimit })

      logger.info(`Decreased concurrent agent limit for user ${updatedUser.id} to ${updatedUser.concurrentAgentLimit}`)
      
      // Stop excess agents if necessary
      const agents = await db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, user.id),
      })
      
      const runningAgents = agents.filter(agent => agent.status === "running")
      if (runningAgents.length > newLimit) {
        const result = await handleExcessAgents(user.id, newLimit)
        logger.info(`Stopped ${result.stoppedCount} excess agents after additional agent cancellation`)
      }
      
      return res.status(200).send({ data: true, error: null })
    }

    // Regular subscription cancellation (not additional agent)
    const [updatedUser] = await db
      .update(usersTable)
      .set({ 
        plan: "free",
        agentLimit: 1, // Reset to free plan limit
        concurrentAgentLimit: 0 // Free users can't run agents
      })
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .returning({ id: usersTable.id, agentLimit: usersTable.agentLimit, concurrentAgentLimit: usersTable.concurrentAgentLimit })

    if (!updatedUser) {
      logger.error("Failed to update user on subscription deletion")
      return res.status(404).send({ data: null, error: "User not found" })
    }
    
    logger.info(`[deleteSubscription] User ${updatedUser.id} downgraded to free plan. concurrentAgentLimit: ${updatedUser.concurrentAgentLimit}`)
    
    // CRITICAL: Stop ALL running agents since free users (concurrentAgentLimit = 0) can't run any agents
    const stopResult = await stopAllRunningAgents(updatedUser.id, "Subscription cancelled - free plan does not allow running agents")
    
    if (stopResult.stoppedCount > 0) {
      logger.info(`[deleteSubscription] Stopped ${stopResult.stoppedCount} running agents for user ${updatedUser.id} after subscription cancellation`)
    }
    
    // Also handle excess agents (free plan only allows 1 agent to exist)
    await handleExcessAgents(updatedUser.id, updatedUser.agentLimit)
    // TODO: Send notification to user about stopped agents
    
    return res.status(200).send({ data: true, error: null })
  } catch (error) {
    logger.error("Error deleting subscription:", error)
    return res.status(500).send({ data: null, error: "Failed to update subscription" })
  }
}
