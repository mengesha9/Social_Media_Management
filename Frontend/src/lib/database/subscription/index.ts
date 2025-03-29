import { PlanName } from "@/features/subscription/constants"
import { Subscription } from "./types"

const plan = "growth" as PlanName

export const subscriptionFn: {
  getUserSubscription: (userId: string) => Promise<Subscription>
  onCancelSubscription: (userId: string) => Promise<boolean>
  onUpgradeSubscription: (userId: string, plan: PlanName) => Promise<void>
  onEditExtraAgents: (userId: string, amount: number) => Promise<boolean>
} = {
  /**
   * Get the user's subscription
   * @param userId - The id of the user
   * @returns The user's subscription
   */
  getUserSubscription: async (userId: string) => {
    const planDetails: Record<PlanName, Subscription> = {
      free: {
        id: userId,
        plan: "free",
        status: "subscribed",
      },
      basic: {
        id: userId,
        plan: "basic",
        nextBillingDate: new Date("2025-04-12").toISOString(),
        status: "subscribed",
        runningAgents: 1,
        weeklyUsageHours: 20,
        invoice: {
          id: "1",
          items: [
            {
              id: "prod_basic_plan_1",
              name: "Basic Plan",
              quantity: 1,
              price: 50,
              billingDate: new Date("2025-04-29").toISOString(),
            },
            {
              id: "prod_hourly_usage_2",
              name: "Hourly Usage",
              quantity: 20,
              price: 17,
              billingDate: new Date("2025-04-12").toISOString(),
            },
          ],
        },
      },
      growth: {
        id: userId,
        plan: "growth",
        nextBillingDate: new Date("2025-04-12").toISOString(),
        status: "subscribed",
        runningAgents: 7,
        invoice: {
          id: "1",
          items: [
            {
              id: "prod_growth_plan_1",
              name: "Growth Plan",
              quantity: 1,
              price: 2000,
              billingDate: new Date("2025-04-29").toISOString(),
            },
            {
              id: "prod_additional_agent_1",
              name: "Additional Agent",
              quantity: 3,
              price: 750,
              billingDate: new Date("2025-04-13").toISOString(),
            },
            {
              id: "prod_additional_agent_1",
              name: "Additional Agent",
              quantity: 5,
              price: 750,
              billingDate: new Date("2025-04-17").toISOString(),
            },
          ],
        },
      },
    }

    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(planDetails[plan])
      }, 1000)
    })
  },

  /**
   * Cancel the user's subscription
   * @param userId - The id of the user
   * @returns Default boolean value
   * TODO: Update the return type to the updated subscription
   */
  onCancelSubscription: async (userId: string) => {
    window.location.href =
      "/dashboard/settings?activePage=subscription&success=true"

    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(true)
      }, 1000)
    })
  },

  /**
   * Upgrade the user's subscription
   * @param userId - The id of the user
   * @param plan - The plan to upgrade to
   * @returns Default boolean value
   * NOTE: The server-side page has an async URL parameter "success={boolean}" that will trigger a re-render of the page when the subscription is upgraded
   */
  onUpgradeSubscription: async (userId: string, plan: PlanName) => {
    window.location.href =
      "/dashboard/settings?activePage=subscription&success=true"

    return new Promise((resolve) => {
      setTimeout(() => {
        resolve()
      }, 1000)
    })
  },

  /**
   * Reduce the number of extra agents the user has
   * @param userId - The id of the user
   * @param amount - The amount of extra agents to reduce to
   * @returns Default boolean value
   * TODO: Update the return type to the updated subscription
   * NOTE: The invoice will reflect depending on the date of the billing cycle
   */
  onEditExtraAgents: async (userId: string, amount: number) => {
    console.log("onEditExtraAgents", userId, amount)

    // window.location.href =
    // "/dashboard/settings?activePage=subscription&success=true"

    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(true)
      }, 1000)
    })
  },
}
