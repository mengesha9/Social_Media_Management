import { type PricingModelDetailsRecord } from "@flowglad/node/resources/shared"
import { type CustomerRetrieveBillingResponse } from "@flowglad/node/resources/customers"
import { flowgladServer } from "@/lib/flowglad"
import { Subscription } from "@/types/flowglad"
import { BaseAgentInfo } from "@/types/agent"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function calculateTotalAgentCreationLimit(): Promise<{
  totalAgentCreationCredits: number
  totalEngagementOnlyCredits: number
  totalFullAccessCredits: number
}> {
  const { catalog, currentSubscriptions } = await flowgladServer.getBilling()
  const filteredSubscriptions =
    currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []
  const userPurchasedPriceIds = filteredSubscriptions.map((sub) => sub.priceId)
  const userPurchasedPriceIdCountMap = userPurchasedPriceIds.reduce<Record<string, number>>(
    (acc: { [x: string]: any }, priceId: string | null) => {
      if (priceId) {
        acc[priceId] = (acc[priceId] || 0) + 1
      }
      return acc
    },
    {},
  )
  // iterate thru catalog.products, if product's defaultpriceid is in userpurchasedpriceids
  // find the feature corresponding to agent creation ie. has type === usage_credit_grant
  // sum up the credit amount
  let totalAgentCreationCredits = 0
  let totalEngagementOnlyCredits = 0
  let totalFullAccessCredits = 0
  catalog?.products?.forEach((product: PricingModelDetailsRecord.Product) => {
    if (userPurchasedPriceIds.includes(product.defaultPrice.id)) {
      const count = userPurchasedPriceIdCountMap[product.defaultPrice.id] || 0
      product.features.forEach((feature) => {
        if (feature.type === "usage_credit_grant") {
          totalAgentCreationCredits += feature.amount * count
          if (feature.slug?.toLowerCase().includes("engagement_only")) {
            totalEngagementOnlyCredits += feature.amount * count
          } else if (feature.slug?.toLowerCase().includes("full_access")) {
            totalFullAccessCredits += feature.amount * count
          }
        }
      })
    }
  })

  return {
    totalAgentCreationCredits,
    totalEngagementOnlyCredits,
    totalFullAccessCredits,
  }
}

export async function getAgentCreationCount(): Promise<{
  totalAgentsCreated: number
  totalEngagementOnlyCreated: number
  totalFullAccessCreated: number
}> {
  const { currentSubscriptions } = await flowgladServer.getBilling()
  const filteredSubscriptions =
    currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []

  let totalAgentsCreated = 0
  let totalEngagementOnlyCreated = 0
  let totalFullAccessCreated = 0

  filteredSubscriptions.forEach((subscription) => {
    const metadata =
      typeof subscription.metadata?.plan === "string"
        ? subscription.metadata?.plan.toLowerCase()
        : ""
    const type: "standard" | "premium" | null = metadata.includes("standard")
      ? "standard"
      : metadata.includes("premium") || metadata.includes("agency")
        ? "premium"
        : null

    const subscriptionItem = subscription.subscriptionItems.find((item) => !item.expiredAt)
    if (subscriptionItem) {
      if (subscriptionItem.metadata?.agentId && !subscriptionItem.metadata?.deleted) {
        totalAgentsCreated += 1
        if (type === "standard") {
          totalEngagementOnlyCreated += 1
        } else if (type === "premium") {
          totalFullAccessCreated += 1
        }
      }
      if (subscriptionItem.metadata?.agentId1 && !subscriptionItem.metadata?.deleted1) {
        totalAgentsCreated += 1
        if (type === "standard") {
          totalEngagementOnlyCreated += 1
        } else if (type === "premium") {
          totalFullAccessCreated += 1
        }
      }
      if (subscriptionItem.metadata?.agentId2 && !subscriptionItem.metadata?.deleted2) {
        totalAgentsCreated += 1
        if (type === "standard") {
          totalEngagementOnlyCreated += 1
        } else if (type === "premium") {
          totalFullAccessCreated += 1
        }
      }
    }
  })

  return {
    totalAgentsCreated,
    totalEngagementOnlyCreated,
    totalFullAccessCreated,
  }
}

// Note: Agent creation balance from Flowglad's checkUsageBalance is not accurate if there are deletions
// use the above getAgentCreationCount function as an alternative
export async function calculateTotalAgentCreationBalance(): Promise<number> {
  const { currentSubscriptions, checkUsageBalance } = await flowgladServer.getBilling()
  const filteredSubscriptions =
    currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []
  // iterate thru prices, see how many usage
  // product has feature, which should have total credits for that product
  const totalAvailableBalance = filteredSubscriptions.reduce((acc: number, sub) => {
    let usageMeterSlug: string | undefined
    const metadata = typeof sub.metadata?.plan === "string" ? sub.metadata?.plan.toLowerCase() : ""
    if (metadata.includes("engagement only")) {
      usageMeterSlug =
        process.env.FLOWGLAD_ENGAGEMENT_ONLY_AGENT_USAGE_METER_SLUG || "engagement_only_agent"
    } else if (metadata.includes("full access") || metadata.includes("agency")) {
      usageMeterSlug =
        process.env.FLOWGLAD_FULL_ACCESS_AGENT_USAGE_METER_SLUG || "full_access_agent"
    }
    if (!usageMeterSlug) {
      return acc
    }
    const usageBalance = checkUsageBalance(usageMeterSlug, {
      subscriptionId: sub.id,
    })
    return acc + (usageBalance?.availableBalance ?? 0)
  }, 0)

  return totalAvailableBalance
}

export async function getConcurrentAgentLimit(): Promise<number> {
  const { currentSubscriptions, checkFeatureAccess } = await flowgladServer.getBilling()
  const filteredSubscriptions =
    currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []
  const oneConcurrentAgentPerPlatform = await checkFeatureAccess(
    process.env.FLOWGLAD_CONCURRENT_AGENTS_FEATURE_SLUG || "one_concurrent_agent_per_platform",
  )
  if (oneConcurrentAgentPerPlatform) {
    return 3
  } else if (filteredSubscriptions.length > 0) {
    return 1
  } else {
    return 0
  }
}

export async function getCurrentPlan(): Promise<string> {
  const { currentSubscriptions } = await flowgladServer.getBilling()
  const filteredSubscriptions =
    currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []
  if (
    filteredSubscriptions.some((sub) =>
      typeof sub.metadata?.plan === "string"
        ? sub.metadata?.plan.toLowerCase().includes("agency")
        : false,
    )
  ) {
    return "agency (3 full access agents)"
  }
  const { totalEngagementOnlyCredits: limitedAgents, totalFullAccessCredits: fullAccessAgents } =
    await calculateTotalAgentCreationLimit()

  let planString = ""
  if (limitedAgents > 0 && fullAccessAgents > 0) {
    planString = `${limitedAgents} engagement only, ${fullAccessAgents} full access agent${fullAccessAgents !== 1 ? "s" : ""}`
  } else if (limitedAgents > 0) {
    planString = `${limitedAgents} engagement only agent${limitedAgents !== 1 ? "s" : ""}`
  } else if (fullAccessAgents > 0) {
    planString = `${fullAccessAgents} full access agent${fullAccessAgents !== 1 ? "s" : ""}`
  }
  return filteredSubscriptions.length > 0 ? planString : "free"
}

export async function getHasUsedTrial(): Promise<boolean> {
  const { currentSubscriptions } = await flowgladServer.getBilling()
  const filteredSubscriptions =
    currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []
  if (filteredSubscriptions.length === 0) {
    return false
  }
  const hasUsedTrial = filteredSubscriptions.some(
    (subscription) =>
      subscription.status !== "trialing" &&
      subscription.metadata &&
      (subscription.metadata.plan === "standard" ||
        subscription.metadata.plan === "premium" ||
        subscription.metadata.plan === "agency"),
  )
  return hasUsedTrial
}

export async function getPlanSubscriptionMap(): Promise<Record<string, Subscription[]>> {
  const { currentSubscriptions } = await flowgladServer.getBilling()
  const filteredSubscriptions =
    currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []
  const planSubscriptionMap: Record<string, Subscription[]> = {}
  filteredSubscriptions.forEach((subscription) => {
    const plan = subscription.metadata?.plan
    if (typeof plan === "string") {
      if (!planSubscriptionMap[plan]) {
        planSubscriptionMap[plan] = []
      }
      planSubscriptionMap[plan].push(
        subscription as CustomerRetrieveBillingResponse.StandardSubscriptionDetails,
      )
    }
  })
  return planSubscriptionMap
}

// Get agents for each "standard" / engagement only, "premium" / full access, "agency" plan
// only include agents that are not deleted and not scheduled for cancellation
export async function getPlanAgentMap(): Promise<Record<string, BaseAgentInfo[]>> {
  const { currentSubscriptions } = await flowgladServer.getBilling()
  const filteredSubscriptions =
    currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []

  const { data, error } = await getUserInfo({ withAgents: true })
  if (error || !data) {
    throw new Error("Error fetching user info")
  }
  const agents: BaseAgentInfo[] = data.agents
  const planAgentMap: Record<string, BaseAgentInfo[]> = {}

  console.log("planAgentMap agents", agents)
  console.log("planAgentMap filteredSubscriptions", filteredSubscriptions)

  filteredSubscriptions.forEach((subscription) => {
    const plan = subscription.metadata?.plan
    if (typeof plan === "string") {
      if (!planAgentMap[plan]) {
        planAgentMap[plan] = []
      }
      const subscriptionItem = subscription.subscriptionItems.find((item) => !item.expiredAt)
      console.log("planAgentMap subscriptionItem", subscriptionItem)
      const agentIdsInSubscription: string[] = []
      if (subscriptionItem) {
        if (
          subscriptionItem.metadata?.agentId &&
          !subscriptionItem.metadata?.deleted &&
          !subscriptionItem.metadata?.cancelScheduledAt
        ) {
          agentIdsInSubscription.push(subscriptionItem.metadata.agentId as string)
        }
        if (
          subscriptionItem.metadata?.agentId1 &&
          !subscriptionItem.metadata?.deleted1 &&
          !subscriptionItem.metadata?.cancelScheduledAt1
        ) {
          agentIdsInSubscription.push(subscriptionItem.metadata.agentId1 as string)
        }
        if (
          subscriptionItem.metadata?.agentId2 &&
          !subscriptionItem.metadata?.deleted2 &&
          !subscriptionItem.metadata?.cancelScheduledAt2
        ) {
          agentIdsInSubscription.push(subscriptionItem.metadata.agentId2 as string)
        }
      }
      console.log("planAgentMap agentIdsInSubscription", agentIdsInSubscription)
      agentIdsInSubscription.forEach((agentId) => {
        const agent = agents.find((agent) => agent.id === agentId)
        if (agent) {
          planAgentMap[plan].push(agent)
        }
      })
    }
  })
  console.log("planAgentMap planAgentMap", planAgentMap)
  return planAgentMap
}

// Get agents for each active subscription
export async function getSubscriptionIdCancellableAgentMap(): Promise<
  Record<string, BaseAgentInfo[]>
> {
  const { currentSubscriptions } = await flowgladServer.getBilling()
  const filteredSubscriptions =
    currentSubscriptions?.filter(
      (subscription) =>
        !subscription.isFreePlan &&
        subscription.status !== "cancellation_scheduled" &&
        subscription.status !== "canceled",
    ) ?? []

  const { data, error } = await getUserInfo({ withAgents: true })
  if (error || !data) {
    throw new Error("Error fetching user info")
  }
  const agents: BaseAgentInfo[] = data.agents
  const subscriptionIdCancellableAgentMap: Record<string, BaseAgentInfo[]> = {}

  console.log("subscriptionIdCancellableAgentMap agents", agents)
  console.log("subscriptionIdCancellableAgentMap filteredSubscriptions", filteredSubscriptions)

  filteredSubscriptions.forEach((subscription) => {
    if (!subscriptionIdCancellableAgentMap[subscription.id]) {
      subscriptionIdCancellableAgentMap[subscription.id] = []
    }
    const subscriptionItem = subscription.subscriptionItems.find((item) => !item.expiredAt)
    console.log("subscriptionIdCancellableAgentMap subscriptionItem", subscriptionItem)
    const agentIdsInSubscription: string[] = []
    if (subscriptionItem) {
      if (
        subscriptionItem.metadata?.agentId &&
        !subscriptionItem.metadata?.deleted &&
        !subscriptionItem.metadata?.cancelScheduledAt
      ) {
        agentIdsInSubscription.push(subscriptionItem.metadata.agentId as string)
      }
      if (
        subscriptionItem.metadata?.agentId1 &&
        !subscriptionItem.metadata?.deleted1 &&
        !subscriptionItem.metadata?.cancelScheduledAt1
      ) {
        agentIdsInSubscription.push(subscriptionItem.metadata.agentId1 as string)
      }
      if (
        subscriptionItem.metadata?.agentId2 &&
        !subscriptionItem.metadata?.deleted2 &&
        !subscriptionItem.metadata?.cancelScheduledAt2
      ) {
        agentIdsInSubscription.push(subscriptionItem.metadata.agentId2 as string)
      }
    }
    console.log("subscriptionIdCancellableAgentMap agentIdsInSubscription", agentIdsInSubscription)
    agentIdsInSubscription.forEach((agentId) => {
      const agent = agents.find((agent) => agent.id === agentId)
      if (agent) {
        subscriptionIdCancellableAgentMap[subscription.id].push(agent)
      }
    })
    // }
  })
  console.log(
    "subscriptionIdCancellableAgentMap subscriptionIdCancellableAgentMap",
    subscriptionIdCancellableAgentMap,
  )
  return subscriptionIdCancellableAgentMap
}

export async function getAgentsToStopForSubscriptionCancellation(): Promise<BaseAgentInfo[]> {
  const { currentSubscriptions } = await flowgladServer.getBilling()
  const filteredSubscriptions =
    currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []

  const { data, error } = await getUserInfo({ withAgents: true })
  if (error || !data) {
    throw new Error("Error fetching user info")
  }
  const agents: BaseAgentInfo[] = data.agents

  const agentsToStop: BaseAgentInfo[] = []
  filteredSubscriptions.forEach((subscription) => {
    if (subscription.status === "cancellation_scheduled" || subscription.status === "canceled") {
      const subscriptionItem = subscription.subscriptionItems.find((item) => !item.expiredAt)
      if (subscriptionItem) {
        if (
          subscriptionItem.metadata?.agentId &&
          subscriptionItem.metadata?.cancelScheduledAt &&
          new Date(subscriptionItem.metadata.cancelScheduledAt as number) <= new Date()
        ) {
          const agent = agents.find((agent) => agent.id === subscriptionItem.metadata?.agentId)
          if (agent) {
            agentsToStop.push(agent)
          }
        }
        if (
          subscriptionItem.metadata?.agentId1 &&
          subscriptionItem.metadata?.cancelScheduledAt1 &&
          new Date(subscriptionItem.metadata.cancelScheduledAt1 as number) <= new Date()
        ) {
          const agent = agents.find((agent) => agent.id === subscriptionItem.metadata?.agentId1)
          if (agent) {
            agentsToStop.push(agent)
          }
        }
        if (
          subscriptionItem.metadata?.agentId2 &&
          subscriptionItem.metadata?.cancelScheduledAt2 &&
          new Date(subscriptionItem.metadata.cancelScheduledAt2 as number) <= new Date()
        ) {
          const agent = agents.find((agent) => agent.id === subscriptionItem.metadata?.agentId2)
          if (agent) {
            agentsToStop.push(agent)
          }
        }
      }
    }
  })
  return agentsToStop
}
