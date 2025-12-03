import { agentsTable, db, eq, usersTable } from "@squib/db"
import logger from "@squib/logger"
import { Request, Response } from "express"
import Stripe from "stripe"
import { handleExcessAgents, stopAllRunningAgents } from "./utils/handleExcessAgents"

const additionalAgentPriceId = process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID

export default async function deleteSubscription(req: Request, res: Response) {
  const { subscription } = req.body as { subscription: Stripe.Subscription }
  const stripeCustomerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id

  logger.info(`[deleteSubscription] Processing subscription deletion for ${subscription.id}`)
  logger.info(
    `[deleteSubscription] Subscription items:`,
    subscription.items.data.map((i) => ({ price: i.price.id, quantity: i.quantity })),
  )

  try {
    // Check if this is an additional agent subscription being cancelled
    // Check both metadata and price IDs
    const isAdditionalAgentByMetadata =
      subscription.metadata?.type === "additional_agent" ||
      subscription.metadata?.type === "additional_agents"
    const hasAdditionalAgentItem =
      additionalAgentPriceId &&
      subscription.items.data.some((item) => item.price.id === additionalAgentPriceId)

    // Check if there's also a main plan subscription
    const hasMainPlan = subscription.items.data.some(
      (item) => item.price.id !== additionalAgentPriceId && item.price.id, // Has a non-additional-agent price
    )

    if ((isAdditionalAgentByMetadata || hasAdditionalAgentItem) && !hasMainPlan) {
      logger.info(
        `[deleteSubscription] Cancelling additional agent subscription (metadata: ${isAdditionalAgentByMetadata}, hasItem: ${hasAdditionalAgentItem})`,
      )

      // Calculate total quantity being cancelled
      let totalQuantity = 0
      if (hasAdditionalAgentItem && additionalAgentPriceId) {
        totalQuantity = subscription.items.data
          .filter((item) => item.price.id === additionalAgentPriceId)
          .reduce((sum, item) => sum + (item.quantity || 1), 0)
      } else if (isAdditionalAgentByMetadata) {
        // If identified by metadata, count all items
        totalQuantity = subscription.items.data.reduce((sum, item) => sum + (item.quantity || 1), 0)
      }

      if (totalQuantity === 0) {
        totalQuantity = 1 // Default to 1 if we can't determine
      }

      logger.info(`[deleteSubscription] Total additional agents being cancelled: ${totalQuantity}`)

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

      // Decrease concurrent agent limit by the quantity but keep it at minimum of 1
      const newLimit = Math.max(1, user.concurrentAgentLimit - totalQuantity)

      const [updatedUser] = await db
        .update(usersTable)
        .set({ concurrentAgentLimit: newLimit })
        .where(eq(usersTable.id, user.id))
        .returning({ id: usersTable.id, concurrentAgentLimit: usersTable.concurrentAgentLimit })

      logger.info(
        `[deleteSubscription] Decreased concurrent agent limit for user ${updatedUser.id} from ${user.concurrentAgentLimit} to ${updatedUser.concurrentAgentLimit} (removed ${totalQuantity} agents)`,
      )

      // Stop excess agents if necessary
      const agents = await db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, user.id),
      })

      const runningAgents = agents.filter((agent) => agent.status === "running")
      if (runningAgents.length > newLimit) {
        const result = await handleExcessAgents(user.id, newLimit)
        logger.info(
          `Stopped ${result.stoppedCount} excess agents after additional agent cancellation`,
        )
      }

      return res.status(200).send({ data: true, error: null })
    }

    // Regular subscription cancellation (not additional agent)
    const [updatedUser] = await db
      .update(usersTable)
      .set({
        plan: "free",
        agentLimit: 1, // Reset to free plan limit
        concurrentAgentLimit: 0, // Free users can't run agents
      })
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .returning({
        id: usersTable.id,
        agentLimit: usersTable.agentLimit,
        concurrentAgentLimit: usersTable.concurrentAgentLimit,
      })

    if (!updatedUser) {
      logger.error("Failed to update user on subscription deletion")
      return res.status(404).send({ data: null, error: "User not found" })
    }

    logger.info(
      `[deleteSubscription] User ${updatedUser.id} downgraded to free plan. concurrentAgentLimit: ${updatedUser.concurrentAgentLimit}`,
    )

    // CRITICAL: Stop ALL running agents since free users (concurrentAgentLimit = 0) can't run any agents
    const stopResult = await stopAllRunningAgents(
      updatedUser.id,
      "Subscription cancelled - free plan does not allow running agents",
    )

    if (stopResult.stoppedCount > 0) {
      logger.info(
        `[deleteSubscription] Stopped ${stopResult.stoppedCount} running agents for user ${updatedUser.id} after subscription cancellation`,
      )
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
