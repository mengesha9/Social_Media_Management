import {
    createSubscriptionCheckout,
    renewSubscription,
    suspendSubscription,
    upgradeFromHourlyToMonthly,
} from "@/features/stripe/stripe"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { loadStripe } from "@stripe/stripe-js"
import { differenceInMinutes } from "date-fns"
import { Invoice } from "../types/subscription"
import {
    calculateBillingPeriod,
    createSuccessResponse,
    findSubscription,
    handleSubscriptionError,
    setupAbortController,
} from "./helpers/subscription"

const stripePk = process.env.NEXT_PUBLIC_STRIPE_PK!
const ADDITIONAL_AGENT_PRICE_ID =
  process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID!
const MONTHLY_PRICE_ID = process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID!

/**
 * Upgrade a user's subscription to a different plan
 * @param user - Current user information
 * @param plan - The plan to upgrade to (HOURLY, MONTHLY, or ADDITIONAL_AGENT)
 * @param signal - Optional AbortSignal for request cancellation
 * @param timeoutMs - Optional timeout in milliseconds
 * @returns Object with success status and any error message
 */
export const upgradeSubscription = async (
  user: UserInfo,
  plan: "HOURLY" | "MONTHLY" | "ADDITIONAL_AGENT",
  signal?: AbortSignal,
  timeoutMs?: number
): Promise<{ success: boolean; error?: string }> => {
  setupAbortController(signal, timeoutMs)

  try {
    let session

    if (user?.plan === "hourly" && plan === "MONTHLY") {
      session = JSON.parse(await upgradeFromHourlyToMonthly())
    } else {
      session = JSON.parse(await createSubscriptionCheckout(plan))
    }

    if (!stripePk) {
      throw new Error("Stripe Public Key not found")
    }

    const stripe = await loadStripe(stripePk)
    if (!stripe) {
      throw new Error("Failed to load Stripe")
    }

    const response = await stripe.redirectToCheckout({
      sessionId: session.id,
    })

    if (response?.error) {
      throw new Error(
        response.error.message || "Failed to upgrade subscription"
      )
    }

    return {
      success: true,
    }
  } catch (error) {
    return handleSubscriptionError(error, "Failed to upgrade subscription")
  }
}

/**
 * Renew a subscription that was previously canceled
 * @param user - Current user information
 * @param invoice - Current invoice data
 * @param subscriptionId - ID of the subscription to renew
 * @param signal - Optional AbortSignal for request cancellation
 * @param timeoutMs - Optional timeout in milliseconds
 * @returns Object with success status, updated invoice, user data, and any error message
 */
export const handleRenewSubscription = async (
  user: UserInfo,
  invoice: Invoice,
  subscriptionId: string,
  signal?: AbortSignal,
  timeoutMs?: number
): Promise<{
  success: boolean
  error?: string
  invoice?: Invoice
  user?: UserInfo
}> => {
  setupAbortController(signal, timeoutMs)

  try {
    const response = JSON.parse(await renewSubscription(subscriptionId))

    if (response.error) {
      throw new Error(response.error.message || "Failed to renew subscription")
    }

    const newUserUpdate = { ...user }
    const oldSubscription = findSubscription(newUserUpdate, subscriptionId)

    oldSubscription.subscriptionStatus = "active"
    oldSubscription.canceledAt = null

    const newInvoiceUpdate = { ...invoice }
    newInvoiceUpdate.items.push({
      subscriptionId: oldSubscription.subscriptionId,
      period_end: new Date(oldSubscription.periodEnd),
      description:
        oldSubscription.priceId === ADDITIONAL_AGENT_PRICE_ID
          ? "Additional Agent"
          : "Growth Plan",
      amount:
        oldSubscription.priceId === ADDITIONAL_AGENT_PRICE_ID ? 75000 : 200000,
      quantity: 1,
    })

    newInvoiceUpdate.items.sort(
      (a: { period_end: Date }, b: { period_end: Date }) =>
        a.period_end.getTime() - b.period_end.getTime()
    )

    return createSuccessResponse(newInvoiceUpdate, newUserUpdate)
  } catch (error) {
    return handleSubscriptionError(error, "Failed to renew subscription")
  }
}

/**
 * Cancel a subscription
 * @param user - Current user information
 * @param invoice - Current invoice data
 * @param subscriptionId - ID of the subscription to cancel
 * @param signal - Optional AbortSignal for request cancellation
 * @param timeoutMs - Optional timeout in milliseconds
 * @returns Object with success status, updated invoice, user data, and any error message
 */
export const handleCancelSubscription = async (
  user: UserInfo,
  invoice: Invoice,
  subscriptionId: string,
  signal?: AbortSignal,
  timeoutMs?: number
): Promise<{
  success: boolean
  error?: string
  invoice?: Invoice
  user?: UserInfo
}> => {
  setupAbortController(signal, timeoutMs)

  try {
    const response = JSON.parse(await suspendSubscription(subscriptionId))

    if (response.error) {
      throw new Error(
        response.error.message || "Failed to suspend subscription"
      )
    }

    const newUserUpdate = { ...user }
    const oldSubscription = findSubscription(newUserUpdate, subscriptionId)

    oldSubscription.subscriptionStatus = "canceled"
    oldSubscription.canceledAt = new Date()

    const newInvoiceUpdate = { ...invoice }
    newInvoiceUpdate.items = newInvoiceUpdate.items.filter(
      (item: { subscriptionId: string }) =>
        item.subscriptionId !== subscriptionId
    )

    return createSuccessResponse(newInvoiceUpdate, newUserUpdate)
  } catch (error) {
    return handleSubscriptionError(error, "Failed to suspend subscription")
  }
}

/**
 * Renew a monthly subscription
 * @param user - Current user information
 * @param subscriptionId - ID of the subscription to renew
 * @param signal - Optional AbortSignal for request cancellation
 * @param timeoutMs - Optional timeout in milliseconds
 * @returns Object with success status, updated invoice, user data, and any error message
 */
export const handleRenewMonthly = async (
  user: UserInfo,
  subscriptionId: string,
  signal?: AbortSignal,
  timeoutMs?: number
): Promise<{
  success: boolean
  error?: string
  invoice?: Invoice
  user?: UserInfo
}> => {
  setupAbortController(signal, timeoutMs)

  try {
    const response = JSON.parse(await renewSubscription(subscriptionId))

    if (response.error) {
      throw new Error(response.error.message || "Failed to renew subscription")
    }

    const newUserUpdate = { ...user }
    const oldCancelledSubscription = newUserUpdate.subscriptions?.find(
      (sub) =>
        sub.subscriptionStatus === "canceled" &&
        sub.priceId === MONTHLY_PRICE_ID
    )

    if (!oldCancelledSubscription) {
      throw new Error("Subscription not found")
    }

    const newInvoiceUpdate = {
      type: "monthly",
      items: [
        {
          subscriptionId: oldCancelledSubscription.subscriptionId,
          period_end: new Date(oldCancelledSubscription.periodEnd),
          description: "Monthly subscription",
          amount: 200000,
          quantity: 1,
        },
      ],
    } as Invoice

    oldCancelledSubscription.subscriptionStatus = "active"
    oldCancelledSubscription.canceledAt = null

    return createSuccessResponse(newInvoiceUpdate, newUserUpdate)
  } catch (error) {
    return handleSubscriptionError(error, "Failed to renew subscription")
  }
}

/**
 * Cancel a monthly subscription
 * @param user - Current user information
 * @param subscriptionId - ID of the subscription to cancel
 * @param signal - Optional AbortSignal for request cancellation
 * @param timeoutMs - Optional timeout in milliseconds
 * @returns Object with success status, updated invoice, user data, and any error message
 */
export const handleCancelMonthly = async (
  user: UserInfo,
  signal?: AbortSignal,
  timeoutMs?: number
): Promise<{
  success: boolean
  error?: string
  invoice?: Invoice
  user?: UserInfo
}> => {
  setupAbortController(signal, timeoutMs)

  try {
    const response = JSON.parse(await suspendSubscription())

    if (response.error) {
      throw new Error(response.error.message || "Failed to cancel subscription")
    }

    const newUserUpdate = { ...user }
    newUserUpdate.subscriptions = newUserUpdate.subscriptions?.map((sub) => {
      if (
        sub.priceId === ADDITIONAL_AGENT_PRICE_ID &&
        sub.subscriptionStatus === "active"
      ) {
        return {
          ...sub,
          subscriptionStatus: "canceled",
          canceledAt: new Date(),
        }
      }
      if (
        sub.priceId === MONTHLY_PRICE_ID &&
        sub.subscriptionStatus === "active"
      ) {
        return {
          ...sub,
          subscriptionStatus: "canceled",
          canceledAt: new Date(),
        }
      }
      return sub
    })

    const newInvoiceUpdate = {
      type: "monthly",
      items: [],
    } as Invoice

    return createSuccessResponse(newInvoiceUpdate, newUserUpdate)
  } catch (error) {
    return handleSubscriptionError(error, "Failed to cancel monthly")
  }
}

/**
 * Cancel an hourly subscription
 * @param user - Current user information
 * @param invoice - Current invoice data
 * @param subscriptionId - ID of the subscription to cancel
 * @param signal - Optional AbortSignal for request cancellation
 * @param timeoutMs - Optional timeout in milliseconds
 * @returns Object with success status, updated invoice, user data, and any error message
 */
export const handleCancelHourly = async (
  user: UserInfo,
  invoice: Invoice,
  signal?: AbortSignal,
  timeoutMs?: number
): Promise<{
  success: boolean
  error?: string
  invoice?: Invoice
  user?: UserInfo
}> => {
  setupAbortController(signal, timeoutMs)

  try {
    const response = JSON.parse(await suspendSubscription())

    if (response.error) {
      throw new Error(response.error.message || "Failed to cancel subscription")
    }

    const newUserUpdate = { ...user }
    newUserUpdate.plan = "free"

    const newInvoiceUpdate = { ...invoice }
    newInvoiceUpdate.type = "free"
    newInvoiceUpdate.items = []

    return createSuccessResponse(newInvoiceUpdate, newUserUpdate)
  } catch (error) {
    return handleSubscriptionError(error, "Failed to cancel hourly")
  }
}

/**
 * Calculate the total usage minutes for the current billing period
 * @param user - User information with session data
 * @returns Total minutes used in the current billing period
 */
export const getSubscriptionUsage = async (user: UserInfo) => {
  const { sunday, nextSunday } = calculateBillingPeriod()

  let weeklyUsageMinutes = user.agentRuntimeSessions
    .filter((session) => {
      return (
        session.endTime.getTime() >= sunday.getTime() &&
        session.endTime.getTime() < nextSunday.getTime()
      )
    })
    .reduce((acc, session) => acc + session.loggedMinutes, 0)

  // if there is a current ongoing session, add that to the weekly usage
  if (user.ongoingAgentRuntimeSessions.length > 0) {
    const ongoingUsageMinutes = user.ongoingAgentRuntimeSessions.reduce(
      (acc, session) =>
        acc + differenceInMinutes(new Date(), session.startTime),
      0
    )
    weeklyUsageMinutes += ongoingUsageMinutes
  }

  return weeklyUsageMinutes
}
