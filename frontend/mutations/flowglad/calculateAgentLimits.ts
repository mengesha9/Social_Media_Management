"use server"

import { flowgladServer } from "@/lib/flowglad"
import logger from "@squib/logger"
import { Subscription } from "@/types/flowglad"
import { type PricingModelDetailsRecord } from "@flowglad/node/resources/shared"
/**
 * Server action to calculate agent creation limits from Flowglad billing data.
 * Must be called from client components via server action.
 */
export async function calculateAgentCreationLimits() {
  try {
    const { catalog, currentSubscriptions } = await flowgladServer.getBilling()

    const filteredSubscriptions =
      currentSubscriptions?.filter((subscription) => !subscription.isFreePlan) ?? []

    const userPurchasedPriceIds = filteredSubscriptions
      .map((sub) => sub.priceId)
      .filter((priceId: string | null): priceId is string => priceId !== null)

    const userPurchasedPriceIdCountMap = userPurchasedPriceIds.reduce<Record<string, number>>(
      (acc: { [x: string]: any }, priceId: string) => {
        acc[priceId] = (acc[priceId] || 0) + 1
        return acc
      },
      {},
    )

    let totalAgentCreationCredits = 0
    let totalEngagementOnlyCredits = 0
    let totalFullAccessCredits = 0

    catalog?.products?.forEach((product: PricingModelDetailsRecord.Product) => {
      if (userPurchasedPriceIds.includes(product.defaultPrice.id)) {
        const count = userPurchasedPriceIdCountMap[product.defaultPrice.id] || 0
        const isEngagementOnly = product.name?.toLowerCase().includes("engagement only")
        const isFullAccess =
          product.name?.toLowerCase().includes("full access") ||
          product.name?.toLowerCase().includes("agency")

        product.features.forEach((feature) => {
          if (feature.type === "usage_credit_grant") {
            const credits = feature.amount * count
            totalAgentCreationCredits += credits

            if (isEngagementOnly) {
              totalEngagementOnlyCredits += credits
            } else if (isFullAccess) {
              totalFullAccessCredits += credits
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
  } catch (error) {
    logger.error("[calculateAgentCreationLimits] Failed to calculate limits", { error })
    return {
      totalAgentCreationCredits: 0,
      totalEngagementOnlyCredits: 0,
      totalFullAccessCredits: 0,
    }
  }
}
