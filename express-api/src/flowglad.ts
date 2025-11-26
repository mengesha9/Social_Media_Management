import Flowglad from "@flowglad/node"
import logger from "@squib/logger"

// Singleton instance
let flowgladClient: Flowglad | null = null

export function getFlowgladClient(): Flowglad {
  if (!flowgladClient) {
    const apiKey = process.env.FLOWGLAD_SECRET_KEY

    if (!apiKey) {
      logger.error("FLOWGLAD_SECRET_KEY not set")
      throw new Error("FLOWGLAD_SECRET_KEY environment variable is required")
    }

    flowgladClient = new Flowglad({ apiKey })
    logger.info("Flowglad client initialized")
  }

  return flowgladClient
}

type Result<T> =
  | {
      ok: true
      data: T
    }
  | {
      ok: false
      error: string
    }

export async function getConcurrentAgentLimit(userId: string): Promise<Result<number>> {
  try {
    const client = getFlowgladClient()
    const billing = await client.customers.retrieveBilling(userId)
    const { currentSubscriptions } = billing
    const filteredSubscriptions =
      currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []

    const featureSlug =
      process.env.FLOWGLAD_CONCURRENT_AGENTS_FEATURE_SLUG || "one_concurrent_agent_per_platform"
    const hasFeature = filteredSubscriptions.some((sub) =>
      sub.experimental?.featureItems
        ?.filter((item) => item.type === "toggle")
        ?.some((item) => item.slug === featureSlug),
    )

    if (hasFeature) {
      return { ok: true, data: 3 }
    } else if (filteredSubscriptions.length > 0) {
      return { ok: true, data: 1 }
    } else {
      return { ok: true, data: 0 }
    }
  } catch (error) {
    logger.error("[flowglad getConcurrentAgentLimit] Error:", error)
    return { ok: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}

export async function getAgentIdsToStopForSubscriptionCancellation(
  userId: string,
): Promise<Result<string[]>> {
  try {
    const client = getFlowgladClient()
    const billing = await client.customers.retrieveBilling(userId)
    const { currentSubscriptions } = billing
    const filteredSubscriptions =
      currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []
    const agentsToStop: string[] = []
    filteredSubscriptions.forEach((subscription) => {
      if (subscription.status === "cancellation_scheduled" || subscription.status === "canceled") {
        const subscriptionItem = subscription.subscriptionItems.find((item) => !item.expiredAt)
        if (subscriptionItem) {
          if (
            subscriptionItem.metadata?.agentId &&
            subscriptionItem.metadata?.cancelScheduledAt &&
            new Date(subscriptionItem.metadata.cancelScheduledAt as number) <= new Date()
          ) {
            agentsToStop.push(subscriptionItem.metadata?.agentId as string)
          }
          if (
            subscriptionItem.metadata?.agentId1 &&
            subscriptionItem.metadata?.cancelScheduledAt1 &&
            new Date(subscriptionItem.metadata.cancelScheduledAt1 as number) <= new Date()
          ) {
            agentsToStop.push(subscriptionItem.metadata?.agentId1 as string)
          }
          if (
            subscriptionItem.metadata?.agentId2 &&
            subscriptionItem.metadata?.cancelScheduledAt2 &&
            new Date(subscriptionItem.metadata.cancelScheduledAt2 as number) <= new Date()
          ) {
            agentsToStop.push(subscriptionItem.metadata?.agentId2 as string)
          }
        }
      }
    })
    return { ok: true, data: agentsToStop }
  } catch (error) {
    logger.error("[flowglad getAgentsToStopForSubscriptionCancellation] Error:", error)
    return { ok: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}

type AgentPlanType = "standard" | "premium" | "agency" | null

export interface AgentEligibilityResult {
  eligible: boolean
  error?: string
  planType?: AgentPlanType
  concurrentLimit?: number
  runningCount?: number
}

/**
 * Checks if a user is eligible to start a specific agent based on their subscription
 * @param userId - The user ID
 * @param agentId - The agent ID to check eligibility for
 * @returns Result indicating if the agent can be started
 */
export async function checkAgentStartEligibility(
  userId: string,
  agentId: string,
): Promise<Result<AgentEligibilityResult>> {
  try {
    const client = getFlowgladClient()
    const billing = await client.customers.retrieveBilling(userId)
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
        ok: true,
        data: {
          eligible: false,
          error: "No active subscription. Please subscribe to start your agent.",
        },
      }
    }

    // Import db to query agent details
    const { db, eq, agentsTable } = await import("@squib/db")

    // Get the agent being started to determine its platform
    const agentToStart = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agentToStart) {
      return {
        ok: true,
        data: {
          eligible: false,
          error: "Agent not found.",
        },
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
        ok: true,
        data: {
          eligible: false,
          error:
            "This agent is not associated with an active subscription. Please ensure your subscription is active.",
        },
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
      where: eq(agentsTable.userId, userId),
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
          const subscriptionItem = subscription.subscriptionItems.find((item) => !item.expiredAt)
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
          const subscriptionItem = subscription.subscriptionItems.find((item) => !item.expiredAt)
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
        ok: true,
        data: {
          eligible: false,
          error: errorMessage,
          planType: agentPlanType,
          concurrentLimit,
          runningCount: runningAgentsCount,
        },
      }
    }

    // All checks passed, user is eligible to start the agent
    return {
      ok: true,
      data: {
        eligible: true,
        planType: agentPlanType,
        concurrentLimit,
        runningCount: runningAgentsCount,
      },
    }
  } catch (error) {
    logger.error("[flowglad checkAgentStartEligibility] Error:", error)
    return { ok: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}
