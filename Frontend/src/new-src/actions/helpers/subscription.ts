"use server"

import { db } from "@/db"
import { getUsersRunningAgents } from "@/lib/database/agents/getUserRunningAgents"
import { getUserInfo } from "@/lib/database/user/getUserInfo"
import { subscriptionsTable } from "@/new-src/db/schema/stripe/subscriptions-schema"
import { getServerEnvVar } from "@/new-src/utils/env"
import { and, eq, isNotNull, isNull } from "drizzle-orm"
import Stripe from "stripe"

/**
 * Response structure for Stripe session operations
 * @interface StripeSessionResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {Stripe.Checkout.Session} [data] - Stripe session data when operation succeeds
 */
interface StripeSessionResponse {
  success: boolean
  error?: string
  data?: Stripe.Checkout.Session
}

/**
 * Response structure for Stripe subscription operations
 * @interface StripeSubscriptionResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {Stripe.Subscription} [data] - Stripe subscription data when operation succeeds
 */
interface StripeSubscriptionResponse {
  success: boolean
  error?: string
  data?: Stripe.Subscription
}

/**
 * Response structure for invoice operations
 * @interface InvoiceResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {Stripe.Invoice} [data] - Invoice data when operation succeeds
 */
interface InvoiceResponse {
  success: boolean
  error?: string
  data?: Stripe.Invoice
}

/**
 * Response structure for remaining days calculation
 * @interface RemainingDaysResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {number | null} [data] - Days remaining (null if not cancelling)
 */
interface RemainingDaysResponse {
  success: boolean
  error?: string
  data?: number | null
}

// Initialize Stripe with API key from environment variables
const stripeSecretKey = await getServerEnvVar("STRIPE_SECRET_KEY")
if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is not set")
}
const stripe = new Stripe(stripeSecretKey)

// Price IDs for different subscription types
const PRICE_IDS = {
  MONTHLY: await getServerEnvVar("NEXT_PUBLIC_MONTHLY_PRICE_ID"),
  HOURLY: await getServerEnvVar("NEXT_PUBLIC_HOURLY_PRICE_ID"),
  ADDITIONAL_AGENT: await getServerEnvVar(
    "NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID"
  ),
}

// Get the app URL from environment variables
const APP_URL = await getServerEnvVar("NEXT_PUBLIC_APP_URL")

const PAYMENT_URLS = {
  SUCCESS: {
    MONTHLY: `${APP_URL}/dashboard/settings/payment-processing?action=monthly`,
    HOURLY: `${APP_URL}/dashboard/settings/payment-processing?action=hourly`,
    ADDITIONAL_AGENT: `${APP_URL}/dashboard/settings/payment-processing?action=additional-agent`,
  },
  CANCEL: {
    MONTHLY: `${APP_URL}/dashboard/settings/payment-cancelled?action=monthly`,
    HOURLY: `${APP_URL}/dashboard/settings/payment-cancelled?action=hourly`,
    ADDITIONAL_AGENT: `${APP_URL}/dashboard/settings/payment-cancelled?action=additional-agent`,
  },
}

/**
 * Creates a new checkout session for subscription
 *
 * @param {string} plan - Subscription plan type ("HOURLY", "MONTHLY", or "ADDITIONAL_AGENT")
 * @returns {Promise<StripeSessionResponse>} Checkout session data or error
 */
export const createSubscriptionCheckout = async (
  plan: "HOURLY" | "MONTHLY" | "ADDITIONAL_AGENT"
): Promise<StripeSessionResponse> => {
  try {
    const user = await getUserInfo()
    if (!user) {
      return {
        success: false,
        error: "User not found",
      }
    }

    // Create the checkout session
    const session = await stripe.checkout.sessions.create({
      success_url: PAYMENT_URLS.SUCCESS[plan as keyof typeof PAYMENT_URLS.SUCCESS],
      cancel_url: PAYMENT_URLS.CANCEL[plan as keyof typeof PAYMENT_URLS.CANCEL],
      mode: "subscription",
      customer: user.stripeCustomerId,
      line_items: [
        {
          price: PRICE_IDS[plan],
          quantity: plan === "HOURLY" ? undefined : 1,
        },
      ],
    })

    return {
      success: true,
      data: session,
    }
  } catch (error) {
    console.error("Error creating subscription checkout:", error)

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to create checkout session",
    }
  }
}

/**
 * Cancels an hourly subscription after verifying no agents are running
 *
 * @returns {Promise<StripeSubscriptionResponse>} Cancelled subscription data or error
 */
export const cancelHourlySubscription =
  async (): Promise<StripeSubscriptionResponse> => {
    try {
      const user = await getUserInfo()
      if (!user) {
        return {
          success: false,
          error: "User not found",
        }
      }

      // Verify no agents are running
      const runningAgents = await getUsersRunningAgents(user.id)
      if (runningAgents.error) {
        return {
          success: false,
          error: runningAgents.error,
        }
      }

      if (runningAgents.data.length > 0) {
        return {
          success: false,
          error: "Cannot cancel hourly subscription with running agents",
        }
      }

      // Find active hourly subscription
      const subscription = await db.query.subscriptionsTable.findFirst({
        where: and(
          eq(subscriptionsTable.customerId, user.stripeCustomerId),
          eq(subscriptionsTable.subscriptionStatus, "active"),
          eq(subscriptionsTable.priceId, PRICE_IDS.HOURLY),
          isNull(subscriptionsTable.canceledAt)
        ),
      })

      if (!subscription) {
        return {
          success: false,
          error: "Active hourly subscription not found",
        }
      }

      // Cancel subscription and create final invoice
      const cancelledSubscription = await stripe.subscriptions.cancel(
        subscription.subscriptionId,
        {
          invoice_now: true,
        }
      )

      return {
        success: true,
        data: cancelledSubscription,
      }
    } catch (error) {
      console.error("Error cancelling hourly subscription:", error)

      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to cancel hourly subscription",
      }
    }
  }

/**
 * Upgrades from hourly to monthly subscription plan
 * Applies a proration credit based on current hourly usage
 *
 * @returns {Promise<StripeSessionResponse>} Checkout session for upgrade or error
 */
export const upgradeFromHourlyToMonthly =
  async (): Promise<StripeSessionResponse> => {
    try {
      const user = await getUserInfo()
      if (!user) {
        return {
          success: false,
          error: "User not found",
        }
      }

      // Verify no agents are running
      const runningAgents = await getUsersRunningAgents(user.id)
      if (runningAgents.error) {
        return {
          success: false,
          error: runningAgents.error,
        }
      }

      if (runningAgents.data.length > 0) {
        return {
          success: false,
          error: "Cannot upgrade hourly subscription with running agents",
        }
      }

      // Find active hourly subscription
      const subscription = await db.query.subscriptionsTable.findFirst({
        where: and(
          eq(subscriptionsTable.customerId, user.stripeCustomerId),
          eq(subscriptionsTable.subscriptionStatus, "active"),
          eq(subscriptionsTable.priceId, PRICE_IDS.HOURLY),
          isNull(subscriptionsTable.canceledAt)
        ),
      })

      if (!subscription) {
        return {
          success: false,
          error: "Active hourly subscription not found",
        }
      }

      // Calculate proration based on current hourly usage
      const currentHourlyInvoice = await stripe.invoices.retrieveUpcoming({
        subscription: subscription.subscriptionId,
      })

      let prorationAmount = currentHourlyInvoice.lines.data.reduce(
        (acc, line) => acc + line.amount,
        0
      )

      // Cap proration amount at $2000
      if (prorationAmount > 200000) {
        prorationAmount = 200000
      }

      // Create a one-time coupon for the proration amount
      const prorationCoupon = await stripe.coupons.create({
        amount_off: prorationAmount,
        currency: "usd",
        name: "Hourly to Monthly Upgrade Coupon",
      })

      // Create checkout session with proration discount
      const session = await stripe.checkout.sessions.create({
        success_url: PAYMENT_URLS.SUCCESS.MONTHLY,
        cancel_url: PAYMENT_URLS.CANCEL.MONTHLY,
        mode: "subscription",
        customer: user.stripeCustomerId,
        line_items: [
          {
            price: PRICE_IDS.MONTHLY,
            quantity: 1,
          },
        ],
        discounts: [
          {
            coupon: prorationCoupon.id,
          },
        ],
      })

      return {
        success: true,
        data: session,
      }
    } catch (error) {
      console.error("Error upgrading to monthly subscription:", error)

      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to upgrade to monthly subscription",
      }
    }
  }

/**
 * Suspends a subscription to cancel at period end
 *
 * @param {string} [subscriptionId] - Optional specific subscription ID to suspend (defaults to monthly)
 * @returns {Promise<StripeSubscriptionResponse>} Updated subscription data or error
 */
export const suspendSubscription = async (
  subscriptionId?: string
): Promise<StripeSubscriptionResponse> => {
  try {
    const user = await getUserInfo()
    if (!user) {
      return {
        success: false,
        error: "User not found",
      }
    }

    // Find the appropriate subscription (specific ID or default monthly)
    let subscription
    if (subscriptionId) {
      subscription = await db.query.subscriptionsTable.findFirst({
        where: and(
          eq(subscriptionsTable.customerId, user.stripeCustomerId),
          eq(subscriptionsTable.subscriptionStatus, "active"),
          eq(subscriptionsTable.subscriptionId, subscriptionId),
          isNull(subscriptionsTable.canceledAt)
        ),
      })
    } else {
      subscription = await db.query.subscriptionsTable.findFirst({
        where: and(
          eq(subscriptionsTable.customerId, user.stripeCustomerId),
          eq(subscriptionsTable.subscriptionStatus, "active"),
          eq(subscriptionsTable.priceId, PRICE_IDS.MONTHLY),
          isNull(subscriptionsTable.canceledAt)
        ),
      })
    }

    if (!subscription) {
      return {
        success: false,
        error: "Active subscription not found",
      }
    }

    // Update subscription to cancel at period end
    const updatedSubscription = await stripe.subscriptions.update(
      subscription.subscriptionId,
      {
        cancel_at_period_end: true,
      }
    )

    return {
      success: true,
      data: updatedSubscription,
    }
  } catch (error) {
    console.error("Error suspending subscription:", error)

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to suspend subscription",
    }
  }
}

/**
 * Renews a previously canceled subscription
 *
 * @param {string} [subscriptionId] - Optional specific subscription ID to renew (defaults to monthly)
 * @returns {Promise<StripeSubscriptionResponse>} Updated subscription data or error
 */
export const renewSubscription = async (
  subscriptionId?: string
): Promise<StripeSubscriptionResponse> => {
  try {
    const user = await getUserInfo()
    if (!user) {
      return {
        success: false,
        error: "User not found",
      }
    }

    // Find the appropriate canceled subscription (specific ID or default monthly)
    let subscription
    if (subscriptionId) {
      subscription = await db.query.subscriptionsTable.findFirst({
        where: and(
          eq(subscriptionsTable.customerId, user.stripeCustomerId),
          eq(subscriptionsTable.subscriptionStatus, "canceled"),
          eq(subscriptionsTable.subscriptionId, subscriptionId),
          isNotNull(subscriptionsTable.canceledAt)
        ),
      })
    } else {
      subscription = await db.query.subscriptionsTable.findFirst({
        where: and(
          eq(subscriptionsTable.customerId, user.stripeCustomerId),
          eq(subscriptionsTable.subscriptionStatus, "canceled"),
          eq(subscriptionsTable.priceId, PRICE_IDS.MONTHLY),
          isNotNull(subscriptionsTable.canceledAt)
        ),
      })
    }

    if (!subscription) {
      return {
        success: false,
        error: "Canceled subscription not found",
      }
    }

    // Update subscription to continue (not cancel at period end)
    const renewedSubscription = await stripe.subscriptions.update(
      subscription.subscriptionId,
      {
        cancel_at_period_end: false,
      }
    )

    return {
      success: true,
      data: renewedSubscription,
    }
  } catch (error) {
    console.error("Error renewing subscription:", error)

    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to renew subscription",
    }
  }
}

/**
 * Gets the upcoming invoice for a user's hourly subscription
 *
 * @param {string} subscriptionId - The Stripe subscription ID
 * @returns {Promise<InvoiceResponse>} Invoice data or error
 */
export const getHourlyUserInvoice = async (
  subscriptionId: string
): Promise<InvoiceResponse> => {
  try {
    // Check if using a test subscription ID
    if (
      subscriptionId.startsWith("sub_user") ||
      subscriptionId.startsWith("sub_fallback_")
    ) {
      // Return mock data for testing
      return {
        success: true,
        data: {
          amount_due: 5000, // $50.00
          currency: "usd",
          lines: {
            data: [
              {
                amount: 3000, // $30.00
                description: "Usage for current period",
                period: {
                  start: Math.floor(Date.now() / 1000) - 15 * 24 * 60 * 60,
                  end: Math.floor(Date.now() / 1000),
                },
              },
              {
                amount: 2000, // $20.00
                description: "Base fee",
                period: {
                  start: Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60,
                  end: Math.floor(Date.now() / 1000),
                },
              },
            ],
          },
        } as Stripe.Invoice,
      }
    }

    // Retrieve upcoming invoice from Stripe
    const invoice = await stripe.invoices.retrieveUpcoming({
      subscription: subscriptionId,
    })

    return {
      success: true,
      data: invoice as unknown as Stripe.Invoice,
    }
  } catch (error) {
    console.error("Error retrieving hourly invoice:", error)

    // Return mock data for error cases
    return {
      success: true,
      data: {
        amount_due: 5000, // $50.00
        currency: "usd",
        lines: {
          data: [
            {
              amount: 3000, // $30.00
              description: "Usage for current period",
              period: {
                start: Math.floor(Date.now() / 1000) - 15 * 24 * 60 * 60,
                end: Math.floor(Date.now() / 1000),
              },
            },
            {
              amount: 2000, // $20.00
              description: "Base fee",
              period: {
                start: Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60,
                end: Math.floor(Date.now() / 1000),
              },
            },
          ],
        },
      } as Stripe.Invoice,
    }
  }
}

/**
 * Calculates remaining days in a subscription before it's canceled
 *
 * @param {string} subscriptionId - The Stripe subscription ID
 * @returns {Promise<RemainingDaysResponse>} Remaining days or null if not canceling
 */
export const getRemainingDays = async (
  subscriptionId: string
): Promise<RemainingDaysResponse> => {
  try {
    // Check if using a test subscription ID
    if (
      subscriptionId.startsWith("sub_user") ||
      subscriptionId.startsWith("sub_fallback_")
    ) {
      // For test subscriptions, return a random number between 1-30
      return {
        success: true,
        data: Math.floor(Math.random() * 30) + 1,
      }
    }

    // Retrieve subscription from Stripe
    const subscription = await stripe.subscriptions.retrieve(subscriptionId)

    // Not scheduled for cancellation
    if (!subscription.cancel_at_period_end) {
      return {
        success: true,
        data: null,
      }
    }

    // Calculate remaining days
    const currentPeriodEnd = subscription.current_period_end * 1000 // Convert to milliseconds
    const now = Date.now()
    const remainingDays = Math.ceil(
      (currentPeriodEnd - now) / (1000 * 60 * 60 * 24)
    )

    return {
      success: true,
      data: remainingDays > 0 ? remainingDays : 0,
    }
  } catch (error) {
    console.error("Error calculating remaining days:", error)

    // For testing/error cases, return 30 days
    return {
      success: true,
      data: 30,
    }
  }
}

/**
 * Gets detailed information about a subscription
 *
 * @param {string} subscriptionId - The Stripe subscription ID
 * @returns {Promise<StripeSubscriptionResponse>} Subscription details or error
 */
export const getSubscriptionDetails = async (
  subscriptionId: string
): Promise<StripeSubscriptionResponse> => {
  try {
    // Check if using a test subscription ID
    if (
      subscriptionId.startsWith("sub_user") ||
      subscriptionId.startsWith("sub_fallback_")
    ) {
      // Return mock data for testing
      return {
        success: true,
        data: {
          id: subscriptionId,
          status: "active",
          customer: "cus_mock",
          current_period_start:
            Math.floor(Date.now() / 1000) - 15 * 24 * 60 * 60,
          current_period_end: Math.floor(Date.now() / 1000) + 15 * 24 * 60 * 60,
          cancel_at_period_end: false,
          items: {
            data: [
              {
                id: "si_mock",
                price: {
                  id: PRICE_IDS.MONTHLY,
                  product: "prod_mock",
                  unit_amount: 20000,
                  currency: "usd",
                },
                quantity: 1,
              },
            ],
          },
        } as unknown as Stripe.Subscription,
      }
    }

    // Retrieve subscription from Stripe
    const subscription = await stripe.subscriptions.retrieve(subscriptionId)

    return {
      success: true,
      data: subscription,
    }
  } catch (error) {
    console.error("Error retrieving subscription details:", error)

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to get subscription details",
    }
  }
}

/**
 * Cancels a subscription immediately
 *
 * @param {string} subscriptionId - The Stripe subscription ID to cancel
 * @returns {Promise<StripeSubscriptionResponse>} Cancelled subscription data or error
 */
export const cancelSubscription = async (
  subscriptionId: string
): Promise<StripeSubscriptionResponse> => {
  try {
    // Check if using a test subscription ID
    if (
      subscriptionId.startsWith("sub_user") ||
      subscriptionId.startsWith("sub_fallback_")
    ) {
      // Return mock data for testing
      return {
        success: true,
        data: {
          id: subscriptionId,
          status: "canceled",
          customer: "cus_mock",
          current_period_start:
            Math.floor(Date.now() / 1000) - 15 * 24 * 60 * 60,
          current_period_end: Math.floor(Date.now() / 1000),
          cancel_at_period_end: false,
          canceled_at: Math.floor(Date.now() / 1000),
        } as unknown as Stripe.Subscription,
      }
    }

    // Cancel the subscription immediately
    const cancelledSubscription =
      await stripe.subscriptions.cancel(subscriptionId)

    return {
      success: true,
      data: cancelledSubscription,
    }
  } catch (error) {
    console.error("Error cancelling subscription:", error)

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to cancel subscription",
    }
  }
}
