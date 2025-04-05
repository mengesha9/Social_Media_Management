import { UserInfo } from "@/lib/database/user/getUserInfo"
import { Invoice } from "../../types/subscription"
import { createClientAbortController } from "./agents"

/**
 * Sets up the abort controller for subscription-related actions
 * @param signal - Optional existing AbortSignal
 * @param timeoutMs - Optional timeout in milliseconds
 * @returns An object containing the AbortSignal
 */
export const setupAbortController = (
  signal?: AbortSignal,
  timeoutMs?: number
): { signal: AbortSignal } => {
  let controllerObj = undefined
  if (!signal) {
    controllerObj = createClientAbortController(timeoutMs)
    signal = controllerObj.signal
  }
  return { signal }
}

/**
 * Handles standard error responses for subscription operations
 * @param error - The error that was caught
 * @param defaultMessage - Default error message to display
 * @returns Object with success status and error message
 */
export const handleSubscriptionError = (
  error: unknown,
  defaultMessage: string
): { success: boolean; error: string } => {
  console.error(error)
  return {
    success: false,
    error: error instanceof Error ? error.message : defaultMessage,
  }
}

/**
 * Creates a successful response object for subscription operations
 * @param invoice - The updated invoice data
 * @param user - The updated user data
 * @returns Object with success status and updated data
 */
export const createSuccessResponse = (
  invoice: Invoice,
  user: UserInfo
): { success: boolean; invoice: Invoice; user: UserInfo } => {
  return {
    success: true,
    invoice,
    user: user as UserInfo,
  }
}

/**
 * Finds a subscription by its ID in the user's subscriptions
 * @param user - User info containing subscriptions
 * @param subscriptionId - ID of the subscription to find
 * @throws Error if the subscription is not found
 * @returns The found subscription
 */
export const findSubscription = (user: UserInfo, subscriptionId: string) => {
  const subscription = user.subscriptions?.find(
    (sub) => sub.subscriptionId === subscriptionId
  )

  if (!subscription) {
    throw new Error("Subscription not found")
  }

  return subscription
}

/**
 * Calculates billing period dates (Sunday to Sunday)
 * @returns Object containing the current billing period start and end dates
 */
export const calculateBillingPeriod = () => {
  const now = new Date()
  const sunday = new Date(now)
  sunday.setDate(now.getDate() - now.getDay()) // Get last Sunday
  sunday.setHours(0, 0, 0, 0)
  const nextSunday = new Date(sunday)
  nextSunday.setDate(sunday.getDate() + 7)
  
  return { sunday, nextSunday }
}
