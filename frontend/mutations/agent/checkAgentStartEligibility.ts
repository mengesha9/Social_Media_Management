"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, eq, agentsTable } from "@squib/db"
import { getCurrentPlan, getHasUsedTrial } from "@/lib/flowglad-helpers"
import { flowgladServer } from "@/lib/flowglad"

type AgentPlanType = "standard" | "premium" | "agency" | null

export async function checkAgentStartEligibility(agentId?: string) {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return { eligible: false, error: "User not found" }
  }

  let userPlan: string
  let userHasUsedTrial: boolean
  if (process.env.USE_FLOWGLAD === "true") {
    userPlan = await getCurrentPlan()
    userHasUsedTrial = await getHasUsedTrial()
  } else {
    userPlan = user.plan
    userHasUsedTrial = user.hasUsedTrial
  }

  console.log("[checkAgentStartEligibility] userPlan", userPlan)
  console.log("[checkAgentStartEligibility] userHasUsedTrial", userHasUsedTrial)
  console.log("[checkAgentStartEligibility] user.trialAvailability", user.trialAvailability)

  // Free users can't run any agents
  if (userPlan === "free") {
    // Check if this user should skip trial and go directly to paid
    const skipTrial = !user.trialAvailability || userHasUsedTrial
    return {
      eligible: false,
      error: skipTrial
        ? "Please subscribe to start your agent"
        : "Please start your free trial or subscribe to start your agent",
      needsCheckout: true,
      skipTrial: skipTrial,
    }
  }

  // Check if user has a paid plan or active trial
  if (
    user.plan === "standard" ||
    user.plan === "pro" ||
    user.plan === "trial" ||
    userPlan !== "free"
  ) {
    if (process.env.USE_FLOWGLAD !== "true") {
      // If on trial, check if trial is still active
      if (user.plan === "trial" && user.trialEndsAt) {
        const now = new Date()
        const trialEnd = new Date(user.trialEndsAt)

        if (now > trialEnd) {
          // Trial has expired, they can't use trial again
          return {
            eligible: false,
            error: "Your trial has expired. Please subscribe to continue.",
            needsCheckout: true,
            skipTrial: true,
          }
        }
      }
    }

    // Check concurrent agent limits with Flowglad
    if (agentId && process.env.USE_FLOWGLAD === "true") {
      const billing = await flowgladServer.getBilling()
      const { currentSubscriptions } = billing

      // Filter to only active, non-free subscriptions
      const activeSubscriptions =
        currentSubscriptions?.filter(
          (subscription) =>
            !subscription.isFreePlan &&
            subscription.status !== "cancellation_scheduled" &&
            subscription.status !== "canceled",
        ) ?? []

      // If user has no active subscriptions, they cannot start any agents
      if (activeSubscriptions.length === 0) {
        return {
          eligible: false,
          error: "No active subscription. Please subscribe to start your agent.",
          needsCheckout: true,
        }
      }

      // Get the agent being started to determine its platform
      const agentToStart = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      })

      if (!agentToStart) {
        return {
          eligible: false,
          error: "Agent not found.",
        }
      }

      const agentPlatform = agentToStart.client // twitter, linkedin, or reddit

      // Find which subscription this agent belongs to
      let agentSubscription = null
      let agentPlanType: AgentPlanType = null

      for (const subscription of activeSubscriptions) {
        const subscriptionItem = subscription.subscriptionItems.find((item) => !item.expiredAt)
        if (!subscriptionItem) continue

        const metadata = subscriptionItem.metadata
        const plan =
          typeof subscription.metadata?.plan === "string"
            ? subscription.metadata?.plan.toLowerCase()
            : ""

        // Check if this agent belongs to this subscription
        const agentIds = [
          metadata?.agentId,
          metadata?.agentId1,
          metadata?.agentId2,
        ].filter(Boolean)

        if (agentIds.includes(agentId)) {
          agentSubscription = subscription
          // Determine plan type from metadata
          if (plan.includes("engagement only") || plan.includes("standard")) {
            agentPlanType = "standard"
          } else if (plan.includes("agency")) {
            agentPlanType = "agency"
          } else if (plan.includes("full access") || plan.includes("premium")) {
            agentPlanType = "premium"
          }
          break
        }
      }

      // If agent doesn't belong to any active subscription, they can't start it
      if (!agentSubscription || !agentPlanType) {
        return {
          eligible: false,
          error:
            "This agent is not associated with an active subscription. Please ensure your subscription is active.",
          needsCheckout: true,
        }
      }

      // Count the number of active subscriptions for this plan type
      let subscriptionCountForPlanType = 0
      for (const subscription of activeSubscriptions) {
        const plan =
          typeof subscription.metadata?.plan === "string"
            ? subscription.metadata?.plan.toLowerCase()
            : ""

        let subscriptionPlanType: AgentPlanType = null
        if (plan.includes("engagement only") || plan.includes("standard")) {
          subscriptionPlanType = "standard"
        } else if (plan.includes("agency")) {
          subscriptionPlanType = "agency"
        } else if (plan.includes("full access") || plan.includes("premium")) {
          subscriptionPlanType = "premium"
        }

        if (subscriptionPlanType === agentPlanType) {
          subscriptionCountForPlanType++
        }
      }

      // Calculate concurrent agent limit based on subscription count
      // For agency: 1 agent per platform per subscription
      // For standard/premium: 1 agent total per subscription (any platform)
      let concurrentLimit: number
      if (agentPlanType === "agency") {
        // Agency subscriptions allow 1 agent per platform
        concurrentLimit = subscriptionCountForPlanType * 1
      } else {
        // Both standard and premium have 1 concurrent agent per subscription (any platform)
        concurrentLimit = subscriptionCountForPlanType * 1
      }

      // Get all user agents
      const userAgents = await db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, user.id),
      })

      // Count running agents for this plan type
      let runningAgentsCount = 0

      if (agentPlanType === "agency") {
        // For agency plans, count only running agents on the SAME PLATFORM that belong to agency subscriptions
        for (const agent of userAgents) {
          // Skip the current agent we're trying to start
          if (agent.id === agentId) continue

          // Only count agents that are running AND on the same platform
          if (agent.status !== "running" || agent.client !== agentPlatform) continue

          // Check if this agent belongs to an agency subscription
          for (const subscription of activeSubscriptions) {
            const subscriptionItem = subscription.subscriptionItems.find(
              (item) => !item.expiredAt,
            )
            if (!subscriptionItem) continue

            const plan =
              typeof subscription.metadata?.plan === "string"
                ? subscription.metadata?.plan.toLowerCase()
                : ""

            // Only count if subscription is agency type
            if (!plan.includes("agency")) continue

            // Check if this agent belongs to this subscription
            const agentIds = [
              subscriptionItem.metadata?.agentId,
              subscriptionItem.metadata?.agentId1,
              subscriptionItem.metadata?.agentId2,
            ].filter(Boolean)

            // If agent belongs to an agency subscription, count it
            if (agentIds.includes(agent.id)) {
              runningAgentsCount++
              break
            }
          }
        }
      } else {
        // For standard/premium plans, count all running agents of the same plan type (any platform)
        for (const agent of userAgents) {
          // Skip the current agent we're trying to start
          if (agent.id === agentId) continue

          // Only count agents that are running
          if (agent.status !== "running") continue

          // Check if this agent belongs to a subscription of the same plan type
          for (const subscription of activeSubscriptions) {
            const subscriptionItem = subscription.subscriptionItems.find(
              (item) => !item.expiredAt,
            )
            if (!subscriptionItem) continue

            const plan =
              typeof subscription.metadata?.plan === "string"
                ? subscription.metadata?.plan.toLowerCase()
                : ""

            let subscriptionPlanType: AgentPlanType = null
            if (plan.includes("engagement only") || plan.includes("standard")) {
              subscriptionPlanType = "standard"
            } else if (plan.includes("agency")) {
              subscriptionPlanType = "agency"
            } else if (plan.includes("full access") || plan.includes("premium")) {
              subscriptionPlanType = "premium"
            }

            // Check if this agent belongs to this subscription
            const agentIds = [
              subscriptionItem.metadata?.agentId,
              subscriptionItem.metadata?.agentId1,
              subscriptionItem.metadata?.agentId2,
            ].filter(Boolean)

            // If agent belongs to subscription of same plan type, count it
            if (agentIds.includes(agent.id) && subscriptionPlanType === agentPlanType) {
              runningAgentsCount++
              break
            }
          }
        }
      }

      // Check if user has reached their concurrent limit
      if (runningAgentsCount >= concurrentLimit) {
        let errorMessage: string
        if (agentPlanType === "agency") {
          // Capitalize platform name for display
          const platformDisplay =
            agentPlatform.charAt(0).toUpperCase() + agentPlatform.slice(1).toLowerCase()
          errorMessage = `You've reached your concurrent ${platformDisplay} agent limit (${runningAgentsCount}/${concurrentLimit} from ${subscriptionCountForPlanType} agency subscription${subscriptionCountForPlanType > 1 ? "s" : ""}). Stop another ${platformDisplay} agent to start this one.`
        } else if (agentPlanType === "premium") {
          errorMessage = `You can run ${concurrentLimit} Full Access agent${concurrentLimit > 1 ? "s" : ""} at a time (${subscriptionCountForPlanType} subscription${subscriptionCountForPlanType > 1 ? "s" : ""}). Stop another agent to start this one.`
        } else {
          errorMessage = `You can run ${concurrentLimit} Engagement Only agent${concurrentLimit > 1 ? "s" : ""} at a time (${subscriptionCountForPlanType} subscription${subscriptionCountForPlanType > 1 ? "s" : ""}). Stop another agent to start this one.`
        }

        return {
          eligible: false,
          error: errorMessage,
          runningAgents: runningAgentsCount,
          limit: concurrentLimit,
        }
      }
    } else if (agentId) {
      // Fallback to old logic when not using Flowglad
      const agents = await db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, user.id),
      })

      const runningAgents = agents.filter(
        (agent) => agent.id !== agentId && agent.status === "running",
      )

      if (runningAgents.length >= user.concurrentAgentLimit) {
        const isProOrProTrial =
          user.plan === "pro" || (user.plan === "trial" && user.agentLimit === 10)

        if (isProOrProTrial) {
          return {
            eligible: false,
            error:
              "You've reached your concurrent agent limit. Purchase additional agent slots to run more agents simultaneously.",
            needsCheckout: true,
            checkoutType: "additional-agent",
            runningAgents: runningAgents.length,
            limit: user.concurrentAgentLimit,
          }
        } else if (user.plan === "standard" || (user.plan === "trial" && user.agentLimit === 3)) {
          return {
            eligible: false,
            error: "Upgrade to Pro to run multiple agents simultaneously",
            needsCheckout: false,
            needsUpgrade: true,
            runningAgents: runningAgents.length,
            limit: user.concurrentAgentLimit,
          }
        }
      }
    }

    return { eligible: true, error: null }
  }

  // Default fallback
  return {
    eligible: false,
    error: "Please subscribe to start your agent",
    needsCheckout: true,
  }
}
