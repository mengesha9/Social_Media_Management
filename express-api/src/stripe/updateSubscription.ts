import { agentSettingsTable, agentsTable, db, eq, usersTable } from "@squib/db"
import logger from "@squib/logger"
import { Request, Response } from "express"
import Stripe from "stripe"
import createClient from "../utils/createClient"
import { handleExcessAgents } from "./utils/handleExcessAgents"
import { TEST_MODE_CONFIG, getTestPlanFromPrice } from "./utils/testModeConfig"

const standardPriceId = process.env.NEXT_PUBLIC_STANDARD_PRICE_ID
const proPriceId = process.env.NEXT_PUBLIC_PRO_PRICE_ID
const standardYearlyPriceId = process.env.NEXT_PUBLIC_STANDARD_YEARLY_PRICE_ID
const proYearlyPriceId = process.env.NEXT_PUBLIC_PRO_YEARLY_PRICE_ID
const monthlyPriceId = process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID // Legacy
const additionalAgentPriceId = process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID

if (!standardPriceId || !proPriceId) {
  throw new Error("Required monthly Stripe price IDs are not set")
}

// Yearly price IDs are optional during migration
if (!standardYearlyPriceId || !proYearlyPriceId) {
  logger.warn("Yearly price IDs not set - yearly billing will not be available")
}

export default async function updateSubscription(req: Request, res: Response) {
  const { subscription } = req.body as { subscription: Stripe.Subscription }

  logger.info(
    `[updateSubscription] Processing subscription ${subscription.id} with status ${subscription.status}`,
  )
  logger.info(`[updateSubscription] Subscription metadata:`, subscription.metadata || {})
  logger.info(`[updateSubscription] Subscription has ${subscription.items.data.length} items`)

  // Log all items for debugging
  subscription.items.data.forEach((item, index) => {
    logger.info(
      `[updateSubscription] Item ${index}: Price ID ${item.price.id}, Quantity: ${item.quantity}`,
    )
  })

  // Check subscription metadata first for type
  const isAdditionalAgentByMetadata =
    subscription.metadata?.type === "additional_agent" ||
    subscription.metadata?.type === "additional_agents"

  // Check if this subscription contains additional agents
  const hasAdditionalAgent =
    additionalAgentPriceId &&
    subscription.items.data.some((item) => item.price.id === additionalAgentPriceId)
  const additionalAgentCount = subscription.items.data
    .filter((item) => item.price.id === additionalAgentPriceId)
    .reduce((sum, item) => sum + (item.quantity || 1), 0)

  // Find the plan item (non-additional-agent item)
  const planItem = subscription.items.data.find(
    (item) =>
      item.price.id !== additionalAgentPriceId &&
      (item.price.id === standardPriceId ||
        item.price.id === proPriceId ||
        item.price.id === standardYearlyPriceId ||
        item.price.id === proYearlyPriceId ||
        item.price.id === monthlyPriceId),
  )

  // If this is ONLY an additional agent subscription (no plan item), handle it
  if ((hasAdditionalAgent || isAdditionalAgentByMetadata) && !planItem) {
    logger.info(
      `[updateSubscription] Pure additional agent subscription detected (hasAdditionalAgent: ${hasAdditionalAgent}, isAdditionalAgentByMetadata: ${isAdditionalAgentByMetadata})`,
    )

    // Handle additional agent update
    const stripeCustomerId =
      typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id

    try {
      // Get quantity from metadata or items
      let quantity = parseInt(subscription.metadata?.quantity || "0") || additionalAgentCount

      if (!quantity && isAdditionalAgentByMetadata) {
        quantity = subscription.items.data.reduce((sum, item) => sum + (item.quantity || 1), 0)
      }

      if (quantity > 0) {
        logger.info(`[updateSubscription] Updating additional agents with quantity: ${quantity}`)

        // Get user and update concurrent agent limit
        const [user] = await db
          .select()
          .from(usersTable)
          .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
          .limit(1)

        if (user) {
          // For updates, we need to calculate the total based on all subscription items
          // This handles the case where quantity changes
          const newLimit = Math.min(10, 1 + quantity) // Base 1 + additional agents, cap at 10

          logger.info(
            `[updateSubscription] Updating user ${user.id} concurrent limit to ${newLimit}`,
          )

          await db
            .update(usersTable)
            .set({
              concurrentAgentLimit: newLimit,
            })
            .where(eq(usersTable.id, user.id))

          logger.info(`[updateSubscription] Successfully updated concurrent agent limit`)
        }
      }
    } catch (error) {
      logger.error(`[updateSubscription] Error handling additional agent update:`, error)
    }

    return res.status(200).send({ data: true, error: null })
  }

  // If no plan item found at all, return error
  if (!planItem) {
    logger.warn(`[updateSubscription] No recognized plan price ID in subscription items`)
    return res.status(400).send({ data: null, error: "No valid plan price found" })
  }

  const priceId = planItem.price.id

  let planType: "standard" | "pro" | "trial" | null = null
  let billingInterval: "monthly" | "yearly" = "monthly"

  logger.info(`[updateSubscription] Determining plan type for price ID: ${priceId}`)
  logger.info(
    `[updateSubscription] Known price IDs - Standard: ${standardPriceId}, Pro: ${proPriceId}, Legacy: ${monthlyPriceId}`,
  )

  // Check if we're in test mode first
  if (TEST_MODE_CONFIG.enableTestMode && priceId.startsWith("price_")) {
    logger.warn(
      `[updateSubscription] TEST MODE ACTIVE - Using test plan mapping for price ${priceId}`,
    )
    const testPlan = getTestPlanFromPrice(priceId)
    planType = testPlan.planType
    billingInterval = testPlan.billingInterval
    logger.warn(
      `[updateSubscription] TEST MODE - Mapped to plan: ${planType}, interval: ${billingInterval}`,
    )
  } else {
    switch (priceId) {
      case standardPriceId:
        planType = "standard"
        billingInterval = "monthly"
        break
      case proPriceId:
        planType = "pro"
        billingInterval = "monthly"
        break
      case standardYearlyPriceId:
        planType = "standard"
        billingInterval = "yearly"
        break
      case proYearlyPriceId:
        planType = "pro"
        billingInterval = "yearly"
        break
      case monthlyPriceId: // Legacy support
        planType = "pro"
        billingInterval = "monthly"
        break
      default:
        return res.status(400).send("Invalid price ID")
    }
  }

  logger.info(
    `[updateSubscription] Determined plan type: ${planType}, billing interval: ${billingInterval}`,
  )

  const { data, error } = await updatePlanSubscription(subscription, planType, billingInterval)
  if (error || !data) {
    logger.error(`Error updating to ${planType} ${billingInterval} subscription: `, error)
    return res.status(500).send({ error: error, data: null })
  }

  logger.info(
    `[updateSubscription] Successfully processed subscription ${subscription.id} as ${planType} plan`,
  )
  return res.status(200).send({ data: data, error: null })
}

const updatePlanSubscription = async (
  subscription: Stripe.Subscription,
  planType: "standard" | "pro" | "trial",
  billingInterval: "monthly" | "yearly" = "monthly",
) => {
  const stripeCustomerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id

  try {
    // First, check the current user state to prevent race conditions
    const currentUser = await db.query.usersTable.findFirst({
      where: eq(usersTable.stripeCustomerId, stripeCustomerId),
    })

    if (!currentUser) {
      logger.error(`[updateSubscription] User not found for customer ${stripeCustomerId}`)
      return { data: null, error: "User not found" }
    }

    // Prevent downgrading from a higher plan due to webhook race conditions
    // If user already has a paid plan and we're trying to set a different plan,
    // verify this is intentional by checking subscription dates
    if (currentUser.plan === "pro" && planType === "standard") {
      logger.warn(
        `[updateSubscription] Attempting to downgrade user ${currentUser.id} from pro to standard. Current plan: ${currentUser.plan}, new plan: ${planType}`,
      )
      // Check if this is a legitimate downgrade by looking at subscription creation time
      // If subscription was created in the last minute, this might be a race condition
      const subscriptionCreatedRecently =
        subscription.created && Date.now() / 1000 - subscription.created < 60

      if (subscriptionCreatedRecently) {
        logger.info(
          `[updateSubscription] Skipping potential race condition update. Subscription was created ${Date.now() / 1000 - subscription.created} seconds ago`,
        )
        return { data: true, error: null }
      }
    }

    // Log current state before update
    logger.info(
      `[updateSubscription] Current user state - plan: ${currentUser.plan}, agentLimit: ${currentUser.agentLimit}`,
    )
    const supabase = createClient()
    const isTrialSubscription = subscription.status === "trialing"

    const updateData: any = {
      plan: isTrialSubscription ? "trial" : planType,
      billingInterval: billingInterval,
    }

    if (isTrialSubscription) {
      const trialStartDate = new Date()
      const trialEndDate = new Date(trialStartDate)
      trialEndDate.setDate(trialEndDate.getDate() + 7)

      updateData.hasUsedTrial = true
      updateData.trialStartedAt = trialStartDate
      updateData.trialEndsAt = trialEndDate
    }

    // Update agent limits based on plan type
    // For trials, we still use the underlying plan type (standard/pro) to set correct limits
    if (planType === "standard") {
      updateData.agentLimit = 3 // Standard plan allows creating 3 agents
      updateData.concurrentAgentLimit = 1 // Can only run 1 at a time
    } else if (planType === "pro") {
      updateData.agentLimit = 10 // Pro plan allows up to 10 agents
      updateData.concurrentAgentLimit = 1 // Starts with 1, can buy more at $350/month each
    }

    logger.info(`[updateSubscription] Updating user with data:`, updateData)

    const [updatedUser] = await db
      .update(usersTable)
      .set(updateData)
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .returning({ id: usersTable.id, agentLimit: usersTable.agentLimit, plan: usersTable.plan })

    if (!updatedUser) {
      logger.error("Failed to update user, no user returned: ", updatedUser)
      return { data: null, error: "User not found" }
    }

    logger.info(
      `[updateSubscription] User updated successfully - id: ${updatedUser.id}, plan: ${updatedUser.plan}, agentLimit: ${updatedUser.agentLimit}`,
    )

    // If upgrading to pro (including trial pro), update all agents' post settings to middle values
    if (
      planType === "pro" &&
      currentUser &&
      (currentUser.plan === "free" || currentUser.plan === "standard")
    ) {
      logger.info(
        `[updateSubscription] User upgrading to pro from ${currentUser.plan}, updating agent settings`,
      )

      // Get all user's agents
      const userAgents = await db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, updatedUser.id),
      })

      // Update settings for each agent
      for (const agent of userAgents) {
        const agentSettings = await db.query.agentSettingsTable.findFirst({
          where: eq(agentSettingsTable.agentId, agent.id),
        })

        if (agentSettings) {
          const currentSettings = agentSettings.settings as any

          // Set middle values for Twitter agents
          if (currentSettings.client === "twitter") {
            const updatedSettings = {
              ...currentSettings,
              postBehavior: "approval",
              replyBehavior: "approval",
              repostBehavior: "approval",
              quoteBehavior: "approval",
              likeBehavior: "approval",
              maxPostsPerWeek: 7,
              maxRepliesPerWeek: 14,
              maxRepostsPerWeek: 7,
              maxQuotesPerWeek: 7,
              maxLikesPerWeek: 21,
            }

            await db
              .update(agentSettingsTable)
              .set({ settings: updatedSettings })
              .where(eq(agentSettingsTable.id, agentSettings.id))

            logger.info(`[updateSubscription] Updated Twitter agent settings for agent ${agent.id}`)
          }

          // Set middle values for LinkedIn agents
          else if (currentSettings.client === "linkedin") {
            const updatedSettings = {
              ...currentSettings,
              postBehavior: "approval",
              replyBehavior: "approval",
              reactionBehavior: "approval",
              maxPostsPerWeek: 7,
              maxRepliesPerWeek: 7,
              maxReactionsPerWeek: 14,
            }

            await db
              .update(agentSettingsTable)
              .set({ settings: updatedSettings })
              .where(eq(agentSettingsTable.id, agentSettings.id))

            logger.info(
              `[updateSubscription] Updated LinkedIn agent settings for agent ${agent.id}`,
            )
          }
        }
      }
    }

    // Handle excess agents if plan was downgraded
    if (planType === "standard" && !isTrialSubscription) {
      const result = await handleExcessAgents(updatedUser.id, updatedUser.agentLimit)
      // TODO: Send notification to user about stopped agents
    }

    // check their metadata first
    const { data, error } = await supabase.auth.admin.getUserById(updatedUser.id)

    if (!data.user || error) {
      logger.error("Failed to update user, no user returned or error")
      return { data: null, error: "User not found" }
    }

    if (parseInt(data.user.user_metadata.pending_access) !== 4) {
      // only if they are a new user, then they are in onboarding flow
      await supabase.auth.admin.updateUserById(updatedUser.id, {
        user_metadata: { pending_access: 1 },
      })
    }

    return { data: true, error: null }
  } catch (error) {
    logger.error("Error in updateSubscription:", error)
    return { data: null, error: error }
  }
}
