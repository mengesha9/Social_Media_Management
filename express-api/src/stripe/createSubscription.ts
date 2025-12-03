import { agentSettingsTable, agentsTable, db, eq, usersTable } from "@squib/db"
import logger from "@squib/logger"
import { Request, Response } from "express"
import Stripe from "stripe"
import createClient from "../utils/createClient"
import { sendWelcomeEmail } from "./utils/sendSubscriptionEmails"
import { TEST_MODE_CONFIG, getTestPlanFromPrice } from "./utils/testModeConfig"
import { getUserForWebhook } from "./utils/testUserHandler"

const standardPriceId = process.env.NEXT_PUBLIC_STANDARD_PRICE_ID
const proPriceId = process.env.NEXT_PUBLIC_PRO_PRICE_ID
const standardYearlyPriceId = process.env.NEXT_PUBLIC_STANDARD_YEARLY_PRICE_ID
const proYearlyPriceId = process.env.NEXT_PUBLIC_PRO_YEARLY_PRICE_ID
const monthlyPriceId = process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID // Legacy
const additionalAgentPriceId = process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID

if (!standardPriceId || !proPriceId) {
  throw new Error("Required monthly Stripe price IDs are not set")
}

// Log price IDs on startup for debugging
logger.info(`[createSubscription] Initialized with price IDs:`, {
  standard: standardPriceId,
  pro: proPriceId,
  standardYearly: standardYearlyPriceId || "not set",
  proYearly: proYearlyPriceId || "not set",
  legacy: monthlyPriceId || "not set",
  additionalAgent: additionalAgentPriceId || "NOT SET - ADDITIONAL AGENTS WILL NOT WORK",
})

if (!additionalAgentPriceId) {
  logger.error(
    `[createSubscription] WARNING: NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID is not set! Additional agent subscriptions will not be processed correctly.`,
  )
}

// Yearly price IDs are optional during migration
if (!standardYearlyPriceId || !proYearlyPriceId) {
  logger.warn("Yearly price IDs not set - yearly billing will not be available")
}

export default async function createSubscription(req: Request, res: Response) {
  logger.info(`[createSubscription] ============ WEBHOOK HANDLER CALLED ============`)
  try {
    logger.info(`[createSubscription] Webhook received at ${new Date().toISOString()}`)

    const { subscription } = req.body as { subscription: Stripe.Subscription }

    if (!subscription) {
      logger.error(`[createSubscription] No subscription in request body`, req.body)
      return res.status(400).send({ error: "No subscription data", data: null })
    }

    // Log the entire subscription metadata
    logger.info(
      `[createSubscription] Processing subscription ${subscription.id} with metadata:`,
      subscription.metadata || {},
    )

    // Log all items in the subscription for debugging
    logger.info(
      `[createSubscription] Subscription ${subscription.id} has ${subscription.items.data.length} items:`,
    )
    subscription.items.data.forEach((item, index) => {
      logger.info(
        `[createSubscription] Item ${index}: Price ID ${item.price.id}, Quantity: ${item.quantity}, Product: ${item.price.product}`,
      )
    })

    // Log the specific price IDs we're looking for
    logger.info(
      `[createSubscription] Looking for additional agent price ID: ${additionalAgentPriceId}`,
    )
    logger.info(
      `[createSubscription] Environment check - additionalAgentPriceId is: ${additionalAgentPriceId ? "SET" : "NOT SET"}`,
    )

    // Check subscription metadata first for type
    const isAdditionalAgentByMetadata =
      subscription.metadata?.type === "additional_agent" ||
      subscription.metadata?.type === "additional_agents"

    // Check if any item is an additional agent subscription
    const hasAdditionalAgent =
      additionalAgentPriceId &&
      subscription.items.data.some((item) => item.price.id === additionalAgentPriceId)

    // Check if there's also a plan subscription in the same checkout (e.g., trial upgrade bundle)
    const planItem = subscription.items.data.find(
      (item) =>
        item.price.id === standardPriceId ||
        item.price.id === proPriceId ||
        item.price.id === standardYearlyPriceId ||
        item.price.id === proYearlyPriceId ||
        item.price.id === monthlyPriceId,
    )

    // If only additional agent (no plan change) - check both price ID and metadata
    if ((hasAdditionalAgent || isAdditionalAgentByMetadata) && !planItem) {
      logger.info(
        `[createSubscription] Creating additional agent subscription only (hasAdditionalAgent: ${hasAdditionalAgent}, isAdditionalAgentByMetadata: ${isAdditionalAgentByMetadata})`,
      )
      try {
        const { data, error } = await createAdditionalAgentSubscription(subscription)
        if (error || !data) {
          logger.error(`[createSubscription] Error creating additional agent subscription: `, error)
          return res
            .status(500)
            .send({ error: error || "Failed to create additional agent subscription", data: null })
        }
        logger.info(`[createSubscription] Additional agent subscription created successfully`)
        return res.status(200).send({ data: data, error: null })
      } catch (err) {
        logger.error(
          `[createSubscription] Unexpected error in createAdditionalAgentSubscription: `,
          err,
        )
        return res
          .status(500)
          .send({ error: "Failed to process additional agent subscription", data: null })
      }
    }

    const priceId = subscription.items.data[0].price.id

    logger.info(
      `[createSubscription] Processing subscription ${subscription.id} with price ${priceId} and status ${subscription.status}`,
    )

    let planType: "standard" | "pro" | "trial" | null = null
    let billingInterval: "monthly" | "yearly" = "monthly"

    logger.info(`[createSubscription] Determining plan type for price ID: ${priceId}`)
    logger.info(
      `[createSubscription] Known price IDs - Standard: ${standardPriceId}, Pro: ${proPriceId}, Legacy: ${monthlyPriceId}`,
    )

    // Check if we're in test mode first
    if (TEST_MODE_CONFIG.enableTestMode && priceId.startsWith("price_")) {
      logger.warn(
        `[createSubscription] TEST MODE ACTIVE - Using test plan mapping for price ${priceId}`,
      )
      const testPlan = getTestPlanFromPrice(priceId)
      planType = testPlan.planType
      billingInterval = testPlan.billingInterval
      logger.warn(
        `[createSubscription] TEST MODE - Mapped to plan: ${planType}, interval: ${billingInterval}`,
      )
    } else {
      switch (priceId) {
        case standardPriceId:
          planType = "standard"
          billingInterval = "monthly"
          logger.info(`[createSubscription] Matched standard monthly price ID`)
          break
        case proPriceId:
          planType = "pro"
          billingInterval = "monthly"
          logger.info(`[createSubscription] Matched pro monthly price ID`)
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
          logger.error(
            `[createSubscription] Unknown price ID: ${priceId}. This might be causing plan assignment issues.`,
          )
          return res.status(400).send("Invalid price ID")
      }
    }

    logger.info(
      `[createSubscription] Determined plan type: ${planType}, billing interval: ${billingInterval}`,
    )

    const { data, error } = await createPlanSubscription(subscription, planType, billingInterval)
    if (error || !data) {
      logger.error(`Error creating ${planType} ${billingInterval} subscription: `, error)
      return res.status(500).send({ error: error, data: null })
    }

    logger.info(
      `[createSubscription] Successfully processed subscription ${subscription.id} as ${planType} plan`,
    )
    return res.status(200).send({ data: data, error: null })
  } catch (error) {
    logger.error(`[createSubscription] Unexpected error processing subscription:`, error)
    return res.status(500).send({ error: "Failed to process subscription", data: null })
  }
}

const createPlanSubscription = async (
  subscription: Stripe.Subscription,
  planType: "standard" | "pro" | "trial",
  billingInterval: "monthly" | "yearly" = "monthly",
) => {
  const stripeCustomerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id

  // Handle all possible subscription statuses
  const allowedStatuses = ["active", "trialing", "incomplete"]
  if (!allowedStatuses.includes(subscription.status)) {
    logger.warn(`Unexpected subscription status: ${subscription.status}`)
    // Don't process subscriptions in unexpected states
    if (["incomplete_expired", "canceled", "unpaid"].includes(subscription.status)) {
      return { data: null, error: `Cannot create subscription with status: ${subscription.status}` }
    }
  }

  try {
    const supabase = createClient()

    // In test mode, ensure we have a user to work with
    if (TEST_MODE_CONFIG.enableTestMode) {
      const testUser = await getUserForWebhook(stripeCustomerId)
      if (!testUser) {
        return { data: true, error: null } // Return success to acknowledge webhook
      }
    }

    // Check if user already has a plan set (possible race condition with update webhook)
    const existingUser = await db.query.usersTable.findFirst({
      where: eq(usersTable.stripeCustomerId, stripeCustomerId),
    })

    if (existingUser && existingUser.plan !== "free") {
      logger.warn(
        `[createSubscription] User already has plan ${existingUser.plan} with agentLimit ${existingUser.agentLimit}. Checking if this is a duplicate webhook.`,
      )

      // Check if this is a legitimate plan upgrade or a duplicate webhook
      // If the user already has the same or better plan, skip
      if (
        (planType === "standard" &&
          (existingUser.plan === "standard" || existingUser.plan === "pro")) ||
        (planType === "pro" && existingUser.plan === "pro")
      ) {
        // Also check if agent limits are already set correctly
        const expectedAgentLimit = planType === "standard" ? 3 : 10
        if (existingUser.agentLimit === expectedAgentLimit) {
          logger.info(
            `[createSubscription] User already has ${planType} plan with correct limits. Skipping duplicate webhook.`,
          )
          return { data: true, error: null }
        }
      }

      // If this appears to be a downgrade, it's likely a race condition
      if (existingUser.plan === "pro" && planType === "standard") {
        const subscriptionAge = Date.now() / 1000 - subscription.created
        if (subscriptionAge < 60) {
          // Less than 60 seconds old
          logger.info(
            `[createSubscription] Skipping potential race condition downgrade. Subscription age: ${subscriptionAge}s`,
          )
          return { data: true, error: null }
        }
      }
    }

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
      logger.info(
        `[createSubscription] Setting standard plan limits - agentLimit: 3, concurrentAgentLimit: 1`,
      )
    } else if (planType === "pro") {
      updateData.agentLimit = 10 // Pro plan allows up to 10 agents
      updateData.concurrentAgentLimit = 1 // Starts with 1, can buy more at $350/month each
      logger.info(
        `[createSubscription] Setting pro plan limits - agentLimit: 10, concurrentAgentLimit: 1`,
      )
    }

    logger.info(`[createSubscription] Updating user with data:`, updateData)

    const [updatedUser] = await db
      .update(usersTable)
      .set(updateData)
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .returning({ id: usersTable.id, plan: usersTable.plan, agentLimit: usersTable.agentLimit })

    if (!updatedUser) {
      logger.error("Failed to update user, no user returned: ", updatedUser)
      return { data: null, error: "User not found" }
    }

    logger.info(
      `[createSubscription] User updated successfully - id: ${updatedUser.id}, plan: ${updatedUser.plan}, agentLimit: ${updatedUser.agentLimit}`,
    )

    // If upgrading to pro (including trial pro), update all agents' post settings to middle values
    if (
      planType === "pro" &&
      existingUser &&
      (existingUser.plan === "free" || existingUser.plan === "standard")
    ) {
      logger.info(
        `[createSubscription] User upgrading to pro from ${existingUser.plan}, updating agent settings`,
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
              maxPostsPerWeek: 65,
              maxRepliesPerWeek: 65,
              maxRepostsPerWeek: 15,
              maxQuotesPerWeek: 12,
              maxLikesPerWeek: 100,
            }

            await db
              .update(agentSettingsTable)
              .set({ settings: updatedSettings })
              .where(eq(agentSettingsTable.id, agentSettings.id))

            logger.info(`[createSubscription] Updated Twitter agent settings for agent ${agent.id}`)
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
              `[createSubscription] Updated LinkedIn agent settings for agent ${agent.id}`,
            )
          }
        }
      }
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

    // Send welcome email based on plan type (don't let email failures break the flow)
    try {
      const isTrialing = subscription.status === "trialing"
      if (isTrialing) {
        // Pass the actual plan type along with trial info
        const emailResult = await sendWelcomeEmail(
          updatedUser.id,
          "trial",
          planType as "standard" | "pro",
        )
        if (!emailResult.success) {
          logger.error("Failed to send trial welcome email:", emailResult.error)
        }
      } else {
        // Use the planType we already determined above
        const emailResult = await sendWelcomeEmail(updatedUser.id, planType as "standard" | "pro")
        if (!emailResult.success) {
          logger.error(`Failed to send ${planType} welcome email:`, emailResult.error)
        }
      }
    } catch (emailError) {
      logger.error("Error sending welcome email:", emailError)
      // Continue with the subscription process even if email fails
    }

    return { data: true, error: null }
  } catch (error) {
    logger.error("Error in createSubscription:", error)
    return { data: null, error: error }
  }
}

const createAdditionalAgentSubscription = async (subscription: Stripe.Subscription) => {
  const stripeCustomerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id

  try {
    logger.info(
      `[createAdditionalAgentSubscription] Processing additional agent for customer: ${stripeCustomerId}`,
    )
    logger.info(
      `[createAdditionalAgentSubscription] Subscription metadata:`,
      subscription.metadata || {},
    )
    logger.info(
      `[createAdditionalAgentSubscription] Subscription items:`,
      subscription.items.data.map((i) => ({ price: i.price.id, quantity: i.quantity })),
    )

    // Get fresh user data by stripe customer ID
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .limit(1)

    if (!user) {
      logger.error(
        `[createAdditionalAgentSubscription] User not found for stripe customer: ${stripeCustomerId}`,
      )
      return { data: null, error: "User not found" }
    }

    logger.info(
      `[createAdditionalAgentSubscription] Current user state - plan: ${user.plan}, concurrentAgentLimit: ${user.concurrentAgentLimit}, agentLimit: ${user.agentLimit}`,
    )

    // Pro users and pro trial users (with agentLimit 10) can purchase additional agents
    const isProOrProTrial = user.plan === "pro" || (user.plan === "trial" && user.agentLimit === 10)

    if (!isProOrProTrial) {
      logger.warn(
        `[createAdditionalAgentSubscription] User is not on pro plan (plan: ${user.plan}, agentLimit: ${user.agentLimit}), cannot purchase additional agents`,
      )
      return { data: null, error: "Only Pro plan users can purchase additional agents" }
    }

    // Validate that user won't exceed the maximum concurrent agent limit (10)
    if (user.concurrentAgentLimit >= 10) {
      logger.warn(
        `[createAdditionalAgentSubscription] User already at maximum concurrent agent limit (${user.concurrentAgentLimit})`,
      )
      return { data: null, error: "Maximum concurrent agent limit reached (10 agents)" }
    }

    // Get quantity from metadata first, then try to find in items
    let quantity = parseInt(subscription.metadata?.quantity || "0")

    if (!quantity && additionalAgentPriceId) {
      // Find the additional agent item and get its quantity
      const additionalAgentItem = subscription.items.data.find(
        (item) => item.price.id === additionalAgentPriceId,
      )

      if (additionalAgentItem) {
        quantity = additionalAgentItem.quantity || 1
        logger.info(
          `[createAdditionalAgentSubscription] Additional agent item found with quantity: ${quantity}`,
        )
      }
    }

    // If still no quantity, check if all items might be additional agents
    if (!quantity) {
      // Assume all items in the subscription are additional agents if metadata says so
      if (
        subscription.metadata?.type === "additional_agent" ||
        subscription.metadata?.type === "additional_agents"
      ) {
        quantity = subscription.items.data.reduce((sum, item) => sum + (item.quantity || 1), 0)
        logger.info(`[createAdditionalAgentSubscription] Using total items quantity: ${quantity}`)
      }
    }

    if (!quantity || quantity < 1) {
      logger.error(`[createAdditionalAgentSubscription] Invalid quantity: ${quantity}`)
      logger.error(
        `[createAdditionalAgentSubscription] Available items: ${subscription.items.data.map((i) => i.price.id).join(", ")}`,
      )
      logger.error(`[createAdditionalAgentSubscription] Metadata:`, subscription.metadata)
      return { data: null, error: "Invalid quantity for additional agents" }
    }

    // Calculate new concurrent limit
    const newLimit = Math.min(10, user.concurrentAgentLimit + quantity) // Cap at 10
    logger.info(
      `[createAdditionalAgentSubscription] Updating concurrent limit from ${user.concurrentAgentLimit} to ${newLimit}`,
    )

    // Increment concurrent agent limit by the quantity purchased
    const [updatedUser] = await db
      .update(usersTable)
      .set({
        concurrentAgentLimit: newLimit,
      })
      .where(eq(usersTable.id, user.id))
      .returning({
        id: usersTable.id,
        concurrentAgentLimit: usersTable.concurrentAgentLimit,
        plan: usersTable.plan,
      })

    if (!updatedUser) {
      logger.error(
        `[createAdditionalAgentSubscription] Failed to update user concurrent agent limit`,
      )
      return { data: null, error: "Failed to update user" }
    }

    logger.info(`[createAdditionalAgentSubscription] Successfully updated user ${updatedUser.id}:`)
    logger.info(`  - Plan: ${updatedUser.plan}`)
    logger.info(
      `  - Concurrent limit: ${updatedUser.concurrentAgentLimit} (added ${quantity} agents)`,
    )

    // TODO: Send confirmation email about additional agent purchase

    return { data: true, error: null }
  } catch (error) {
    logger.error(
      `[createAdditionalAgentSubscription] Error creating additional agent subscription:`,
      error,
    )
    return { data: null, error: error }
  }
}
