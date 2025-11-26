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

export async function getConcurrentAgentLimit(userId: string): Promise<number> {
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
  console.log("[flowglad getConcurrentAgentLimit] hasFeature", hasFeature)
  if (hasFeature) {
    return 3
  } else if (filteredSubscriptions.length > 0) {
    return 1
  } else {
    return 0
  }
}

export async function isAgentLimited(userId: string, agentId: string): Promise<boolean> {
  const client = getFlowgladClient()
  const billing = await client.customers.retrieveBilling(userId)
  const { catalog, currentSubscriptions } = billing
  const subscription = currentSubscriptions?.find((subscription) =>
    subscription.subscriptionItems?.some(
      (item) =>
        !item.expiredAt &&
        (item.metadata?.agentId === agentId ||
          item.metadata?.agentId1 === agentId ||
          item.metadata?.agentId2 === agentId),
    ),
  )
  const priceId = subscription?.priceId
  const product = catalog?.products?.find((product) => product.defaultPrice.id === priceId)
  if (!product) {
    return true
  }
  const isLimited = product.features.some((feature) => {
    if (feature.type === "usage_credit_grant") {
      if (feature.slug?.toLowerCase().includes("engagement_only")) {
        return true
      }
    }
    return false
  })
  return isLimited
}
