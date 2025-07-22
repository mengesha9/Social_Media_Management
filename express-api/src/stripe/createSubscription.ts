import { db, eq, usersTable } from "@squib/db"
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

// Yearly price IDs are optional during migration
if (!standardYearlyPriceId || !proYearlyPriceId) {
  logger.warn("Yearly price IDs not set - yearly billing will not be available")
}

export default async function createSubscription(req: Request, res: Response) {
  const { subscription } = req.body as { subscription: Stripe.Subscription }
  const priceId = subscription.items.data[0].price.id
  
  // Check if this is an additional agent purchase
  if (priceId === additionalAgentPriceId) {
          logger.info("Creating additional agent subscription")
    const { data, error } = await createAdditionalAgentSubscription(subscription)
    if (error || !data) {
              logger.error("Error creating additional agent subscription: ", error)
      return res.status(500).send({ error: error, data: null })
    }
          logger.info("Additional agent subscription created")
    return res.status(200).send({ data: data, error: null })
  }
  
  // Check if this is an additional agent purchase
  if (priceId === additionalAgentPriceId) {
    console.log("Creating additional agent subscription")
    const { data, error } = await createAdditionalAgentSubscription(subscription)
    if (error || !data) {
      console.log("Error creating additional agent subscription: ", error)
      return res.status(500).send({ error: error, data: null })
    }
    console.log("Additional agent subscription created")
    return res.status(200).send({ data: data, error: null })
  }
  
  let planType: "standard" | "pro" | "trial" | null = null
  let billingInterval: "monthly" | "yearly" = "monthly"
  
  // Check if we're in test mode first
  if (TEST_MODE_CONFIG.enableTestMode && priceId.startsWith("price_")) {
    const testPlan = getTestPlanFromPrice(priceId)
    planType = testPlan.planType
    billingInterval = testPlan.billingInterval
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

  const { data, error } = await createPlanSubscription(subscription, planType, billingInterval)
  if (error || !data) {
    logger.error(`Error creating ${planType} ${billingInterval} subscription: `, error)
    return res.status(500).send({ error: error, data: null })
  }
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
    
    const isTrialSubscription = subscription.status === "trialing"

    const updateData: any = {
      plan: isTrialSubscription ? "trial" : planType,
      billingInterval: billingInterval,
    }

    if (isTrialSubscription) {
      const trialStartDate = new Date()
      const trialEndDate = new Date(trialStartDate)
      trialEndDate.setDate(trialEndDate.getDate() + 3)

      updateData.hasUsedTrial = true
      updateData.trialStartedAt = trialStartDate
      updateData.trialEndsAt = trialEndDate
    }

    // Update agent limits based on plan type
    if (planType === "standard" || isTrialSubscription) {
      updateData.agentLimit = 3 // Standard plan and trials allow creating 3 agents
      updateData.concurrentAgentLimit = 1 // Can only run 1 at a time
    } else if (planType === "pro") {
      updateData.agentLimit = 10 // Pro plan allows up to 10 agents
      updateData.concurrentAgentLimit = 1 // Starts with 1, can buy more at $350/month each
    }

    const [updatedUser] = await db
      .update(usersTable)
      .set(updateData)
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .returning({ id: usersTable.id })

    if (!updatedUser) {
      logger.error("Failed to update user, no user returned: ", updatedUser)
      return { data: null, error: "User not found" }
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
        const emailResult = await sendWelcomeEmail(updatedUser.id, "trial")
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

const createAdditionalAgentSubscription = async (subscription: Stripe.Subscription) => {
  const stripeCustomerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id

  try {
    console.log("Processing additional agent subscription for customer: ", stripeCustomerId)

    // Get user by stripe customer ID
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.stripeCustomerId, stripeCustomerId))
      .limit(1)

    if (!user) {
      console.log("User not found for stripe customer: ", stripeCustomerId)
      return { data: null, error: "User not found" }
    }

    // Only pro users can purchase additional agents
    if (user.plan !== "pro") {
      console.log("User is not on pro plan, cannot purchase additional agents")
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
      console.log("Failed to update user concurrent agent limit")
      return { data: null, error: "Failed to update user" }
    }

    console.log(`Updated user ${updatedUser.id} concurrent agent limit to ${updatedUser.concurrentAgentLimit}`)

    // TODO: Send confirmation email about additional agent purchase

    return { data: true, error: null }
  } catch (error) {
    console.error("Error creating additional agent subscription:", error)
    return { data: null, error: error }
  }
}
