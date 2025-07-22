import { Request, Response } from "express"
import Stripe from "stripe"
import createClient from "../utils/createClient"
import { db, eq, usersTable } from "@squib/db"
import { handleExcessAgents } from "./utils/handleExcessAgents"
import { TEST_MODE_CONFIG, getTestPlanFromPrice } from "./utils/testModeConfig"
import { getUserForWebhook } from "./utils/testUserHandler"

const standardPriceId = process.env.NEXT_PUBLIC_STANDARD_PRICE_ID
const proPriceId = process.env.NEXT_PUBLIC_PRO_PRICE_ID
const standardYearlyPriceId = process.env.NEXT_PUBLIC_STANDARD_YEARLY_PRICE_ID
const proYearlyPriceId = process.env.NEXT_PUBLIC_PRO_YEARLY_PRICE_ID
const monthlyPriceId = process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID // Legacy

if (!standardPriceId || !proPriceId) {
  throw new Error("Required monthly Stripe price IDs are not set")
}

// Yearly price IDs are optional during migration
if (!standardYearlyPriceId || !proYearlyPriceId) {
  console.warn("Yearly price IDs not set - yearly billing will not be available")
}

export default async function updateSubscription(req: Request, res: Response) {
  console.log("Updating subscription")
  const { subscription } = req.body as { subscription: Stripe.Subscription }
  const priceId = subscription.items.data[0].price.id
  console.log("Subscription price ID: ", priceId)
  
  let planType: "standard" | "pro" | "trial" | null = null
  let billingInterval: "monthly" | "yearly" = "monthly"
  
  // Check if we're in test mode first
  if (TEST_MODE_CONFIG.enableTestMode && priceId.startsWith("price_")) {
    console.log("Test mode enabled - using default plan mapping")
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
        console.log("Invalid price ID: ", priceId)
        return res.status(400).send("Invalid price ID")
    }
  }

  console.log(`Updating to ${planType} ${billingInterval} subscription`)
  const { data, error } = await updatePlanSubscription(subscription, planType, billingInterval)
  if (error || !data) {
    console.log(`Error updating to ${planType} ${billingInterval} subscription: `, error)
    return res.status(500).send({ error: error, data: null })
  }
  console.log(`${planType} ${billingInterval} subscription updated`)
  return res.status(200).send({ data: data, error: null })
}

const updatePlanSubscription = async (
  subscription: Stripe.Subscription,
  planType: "standard" | "pro" | "trial",
  billingInterval: "monthly" | "yearly" = "monthly"
) => {
  const stripeCustomerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id

  try {
    const supabase = createClient()
    console.log("Updating user with stripe customer id: ", stripeCustomerId)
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
      .returning({ id: usersTable.id, agentLimit: usersTable.agentLimit, plan: usersTable.plan })

    if (!updatedUser) {
      console.log("Failed to update user, no user returned: ", updatedUser)
      return { data: null, error: "User not found" }
    }

    // Handle excess agents if plan was downgraded
    if (planType === "standard" && !isTrialSubscription) {
      const result = await handleExcessAgents(updatedUser.id, updatedUser.agentLimit)
      if (result.stoppedCount > 0) {
        console.log(`Stopped ${result.stoppedCount} excess agents for user ${updatedUser.id} after downgrade to ${planType}`)
        // TODO: Send notification to user about stopped agents
      }
    }

    // check their metadata first
    const { data, error } = await supabase.auth.admin.getUserById(updatedUser.id)

    if (!data.user || error) {
      console.log("Failed to update user, no user returned or error")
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
    console.error(error)
    return { data: null, error: error }
  }
}
