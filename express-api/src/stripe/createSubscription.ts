import { db, eq, usersTable, agentsTable, agentSettingsTable } from "@squib/db"
import { Request, Response } from "express"
import Stripe from "stripe"
import createClient from "../utils/createClient"
import { sendWelcomeEmail } from "./utils/sendSubscriptionEmails"
import { TEST_MODE_CONFIG, getTestPlanFromPrice } from "./utils/testModeConfig"
import { getUserForWebhook } from "./utils/testUserHandler"
import logger from "@squib/logger"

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
  standardYearly: standardYearlyPriceId || 'not set',
  proYearly: proYearlyPriceId || 'not set',
  legacy: monthlyPriceId || 'not set',
  additionalAgent: additionalAgentPriceId || 'not set'
})

// Yearly price IDs are optional during migration
if (!standardYearlyPriceId || !proYearlyPriceId) {
  logger.warn("Yearly price IDs not set - yearly billing will not be available")
}

export default async function createSubscription(req: Request, res: Response) {
  const { subscription } = req.body as { subscription: Stripe.Subscription }
  
  // Log all items in the subscription for debugging
  logger.info(`[createSubscription] Subscription ${subscription.id} has ${subscription.items.data.length} items:`)
  subscription.items.data.forEach((item, index) => {
    logger.info(`[createSubscription] Item ${index}: Price ID ${item.price.id}, Product: ${item.price.product}`)
  })
  
  const priceId = subscription.items.data[0].price.id
  
  logger.info(`[createSubscription] Processing subscription ${subscription.id} with price ${priceId} and status ${subscription.status}`)
  
  // Check if this is an additional agent purchase
  if (priceId === additionalAgentPriceId) {
    logger.info(`[createSubscription] Creating additional agent subscription`)
    const { data, error } = await createAdditionalAgentSubscription(subscription)
    if (error || !data) {
      logger.error(`[createSubscription] Error creating additional agent subscription: `, error)
      return res.status(500).send({ error: error, data: null })
    }
    logger.info(`[createSubscription] Additional agent subscription created successfully`)
    return res.status(200).send({ data: data, error: null })
  }
  
  let planType: "standard" | "pro" | "trial" | null = null
  let billingInterval: "monthly" | "yearly" = "monthly"
  
  logger.info(`[createSubscription] Determining plan type for price ID: ${priceId}`)
  logger.info(`[createSubscription] Known price IDs - Standard: ${standardPriceId}, Pro: ${proPriceId}, Legacy: ${monthlyPriceId}`)
  
  // Check if we're in test mode first
  if (TEST_MODE_CONFIG.enableTestMode && priceId.startsWith("price_")) {
    logger.warn(`[createSubscription] TEST MODE ACTIVE - Using test plan mapping for price ${priceId}`)
    const testPlan = getTestPlanFromPrice(priceId)
    planType = testPlan.planType
    billingInterval = testPlan.billingInterval
    logger.warn(`[createSubscription] TEST MODE - Mapped to plan: ${planType}, interval: ${billingInterval}`)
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
        logger.error(`[createSubscription] Unknown price ID: ${priceId}. This might be causing plan assignment issues.`)
        return res.status(400).send("Invalid price ID")
    }
  }

  logger.info(`[createSubscription] Determined plan type: ${planType}, billing interval: ${billingInterval}`)
  
  const { data, error } = await createPlanSubscription(subscription, planType, billingInterval)
  if (error || !data) {
    logger.error(`Error creating ${planType} ${billingInterval} subscription: `, error)
    return res.status(500).send({ error: error, data: null })
  }
  
  logger.info(`[createSubscription] Successfully processed subscription ${subscription.id} as ${planType} plan`)
  return res.status(200).send({ data: data, error: null })
}

const createPlanSubscription = async (
  subscription: Stripe.Subscription,
  planType: "standard" | "pro" | "trial",
  billingInterval: "monthly" | "yearly" = "monthly"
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
      logger.warn(`[createSubscription] User already has plan ${existingUser.plan} with agentLimit ${existingUser.agentLimit}. Checking if this is a duplicate webhook.`)
      
      // If the subscription was created very recently and user already has a plan, skip
      const subscriptionAge = Date.now() / 1000 - subscription.created
      if (subscriptionAge < 10) { // Less than 10 seconds old
        logger.info(`[createSubscription] Skipping duplicate webhook. Subscription age: ${subscriptionAge}s`)
        return { data: true, error: null }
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
      logger.info(`[createSubscription] Setting standard plan limits - agentLimit: 3, concurrentAgentLimit: 1`)
    } else if (planType === "pro") {
      updateData.agentLimit = 10 // Pro plan allows up to 10 agents
      updateData.concurrentAgentLimit = 1 // Starts with 1, can buy more at $350/month each
      logger.info(`[createSubscription] Setting pro plan limits - agentLimit: 10, concurrentAgentLimit: 1`)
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
    
    logger.info(`[createSubscription] User updated successfully - id: ${updatedUser.id}, plan: ${updatedUser.plan}, agentLimit: ${updatedUser.agentLimit}`)

    // If upgrading to pro (including trial pro), update all agents' post settings to middle values
    if (planType === "pro" && existingUser && (existingUser.plan === "free" || existingUser.plan === "standard")) {
      logger.info(`[createSubscription] User upgrading to pro from ${existingUser.plan}, updating agent settings`)
      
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
              
            logger.info(`[createSubscription] Updated LinkedIn agent settings for agent ${agent.id}`)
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
        const emailResult = await sendWelcomeEmail(updatedUser.id, "trial", planType as "standard" | "pro")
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
    logger.info("Processing additional agent subscription for customer: ", stripeCustomerId)

    // Get user by stripe customer ID
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .limit(1)

    if (!user) {
      logger.warn("User not found for stripe customer: ", stripeCustomerId)
      return { data: null, error: "User not found" }
    }

    // Only pro users can purchase additional agents
    if (user.plan !== "pro") {
      logger.warn("User is not on pro plan, cannot purchase additional agents")
      return { data: null, error: "Only Pro plan users can purchase additional agents" }
    }

    // Increment concurrent agent limit
    const [updatedUser] = await db
      .update(usersTable)
      .set({
        concurrentAgentLimit: user.concurrentAgentLimit + 1,
      })
      .where(eq(usersTable.id, user.id))
      .returning({ id: usersTable.id, concurrentAgentLimit: usersTable.concurrentAgentLimit })

    if (!updatedUser) {
      logger.error("Failed to update user concurrent agent limit")
      return { data: null, error: "Failed to update user" }
    }

    logger.info(`Updated user ${updatedUser.id} concurrent agent limit to ${updatedUser.concurrentAgentLimit}`)

    // TODO: Send confirmation email about additional agent purchase

    return { data: true, error: null }
  } catch (error) {
    logger.error("Error creating additional agent subscription:", error)
    return { data: null, error: error }
  }
}


