"use server"

import * as StripeHelpers from "@/new-src/actions/helpers/subscription";
import { UserData } from "@/new-src/utils/supabase/getUserData";
import { differenceInMinutes } from "date-fns";

/**
 * Subscription Module
 * 
 * Provides server-side actions for subscription management.
 * Handles subscription creation, cancellation, renewal, and upgrades.
 */

/**
 * Response structure for subscription operations
 * @interface SubscriptionResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} [data] - Result data when operation succeeds
 */
interface SubscriptionResponse {
  success: boolean;
  error?: string;
  data?: Record<string, unknown>;
}

/**
 * Creates a checkout session for a subscription
 * 
 * @param {"HOURLY" | "MONTHLY" | "ADDITIONAL_AGENT"} plan - Plan to create checkout for
 * @returns {Promise<SubscriptionResponse>} Result with checkout session details
 */
export async function createSubscription(
  plan: "HOURLY" | "MONTHLY" | "ADDITIONAL_AGENT"
): Promise<SubscriptionResponse> {
  try {
    const result = await StripeHelpers.createSubscriptionCheckout(plan);
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    return {
      success: true,
      data: {
        sessionId: result.data?.id
      }
    };
  } catch (error) {
    console.error("Error creating subscription:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create subscription",
    };
  }
}

/**
 * Upgrades a user's subscription to a different plan
 * Redirects to Stripe checkout with appropriate proration if applicable
 * 
 * @param {UserData} user - Current user information
 * @param {"HOURLY" | "MONTHLY" | "ADDITIONAL_AGENT"} plan - Plan to upgrade to
 * @returns {Promise<SubscriptionResponse>} Result of the upgrade operation
 */
export async function upgradeSubscription(
  user: UserData,
  plan: "HOURLY" | "MONTHLY" | "ADDITIONAL_AGENT"
): Promise<SubscriptionResponse> {
  try {
    // Handle special case for upgrading from hourly to monthly
    let checkoutSession;
    if (user.plan === "hourly" && plan === "MONTHLY") {
      const result = await StripeHelpers.upgradeFromHourlyToMonthly();
      if (!result.success) {
        throw new Error(result.error);
      }
      checkoutSession = result.data;
    } else {
      // Standard subscription creation
      const result = await StripeHelpers.createSubscriptionCheckout(plan);
      if (!result.success) {
        throw new Error(result.error);
      }
      checkoutSession = result.data;
    }

    // Return session ID for client-side redirect
    return {
      success: true,
      data: {
        sessionId: checkoutSession?.id
      }
    };
  } catch (error) {
    console.error("Error upgrading subscription:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to upgrade subscription",
    };
  }
}

/**
 * Suspends a subscription (cancels at period end)
 * 
 * @param {string} [subscriptionId] - ID of subscription to suspend (defaults to monthly if not provided)
 * @returns {Promise<SubscriptionResponse>} Result of the suspension operation
 */
export async function cancelSubscription(
  subscriptionId?: string
): Promise<SubscriptionResponse> {
  try {
    const result = await StripeHelpers.suspendSubscription(subscriptionId);
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    return {
      success: true,
      data: {
        subscription: result.data
      }
    };
  } catch (error) {
    console.error("Error canceling subscription:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to cancel subscription",
    };
  }
}

/**
 * Immediately cancels an hourly subscription
 * Creates a final invoice for usage up to cancellation point
 * 
 * @returns {Promise<SubscriptionResponse>} Result of the cancellation operation
 */
export async function cancelHourlySubscription(): Promise<SubscriptionResponse> {
  try {
    const result = await StripeHelpers.cancelHourlySubscription();
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    return {
      success: true,
      data: {
        subscription: result.data
      }
    };
  } catch (error) {
    console.error("Error canceling hourly subscription:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to cancel hourly subscription",
    };
  }
}

/**
 * Renews a previously canceled subscription
 * 
 * @param {string} [subscriptionId] - ID of subscription to renew (defaults to monthly if not provided)
 * @returns {Promise<SubscriptionResponse>} Result of the renewal operation
 */
export async function renewSubscription(
  subscriptionId?: string
): Promise<SubscriptionResponse> {
  try {
    const result = await StripeHelpers.renewSubscription(subscriptionId);
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    return {
      success: true,
      data: {
        subscription: result.data
      }
    };
  } catch (error) {
    console.error("Error renewing subscription:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to renew subscription",
    };
  }
}

/**
 * Gets upcoming invoice for a subscription
 * 
 * @param {string} subscriptionId - ID of subscription to get invoice for
 * @returns {Promise<SubscriptionResponse>} Invoice data or error
 */
export async function getSubscriptionInvoice(
  subscriptionId: string
): Promise<SubscriptionResponse> {
  try {
    const result = await StripeHelpers.getHourlyUserInvoice(subscriptionId);
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    return {
      success: true,
      data: {
        invoice: result.data
      }
    };
  } catch (error) {
    console.error("Error getting subscription invoice:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to get subscription invoice",
    };
  }
}

/**
 * Gets remaining days before subscription cancellation
 * 
 * @param {string} subscriptionId - ID of subscription to check
 * @returns {Promise<SubscriptionResponse>} Days remaining or null
 */
export async function getSubscriptionRemainingDays(
  subscriptionId: string
): Promise<SubscriptionResponse> {
  try {
    const result = await StripeHelpers.getRemainingDays(subscriptionId);
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    return {
      success: true,
      data: {
        remainingDays: result.data
      }
    };
  } catch (error) {
    console.error("Error getting remaining days:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to get remaining days",
    };
  }
}

/**
 * Calculates the total usage minutes for the current billing period
 * Used for displaying usage metrics to users
 * 
 * @param {UserData} user - User data including agent runtime sessions
 * @returns {Promise<SubscriptionResponse>} Calculated usage minutes
 */
export async function getSubscriptionUsage(
  user: UserData
): Promise<SubscriptionResponse> {
  try {
    // Calculate the current billing period (Sunday to Sunday)
    const now = new Date();
    const sunday = new Date(now);
    sunday.setDate(now.getDate() - now.getDay()); // Get last Sunday
    sunday.setHours(0, 0, 0, 0);
    const nextSunday = new Date(sunday);
    nextSunday.setDate(sunday.getDate() + 7);
    
    // Calculate minutes used in completed sessions this period
    let weeklyUsageMinutes = 0;
    
    // Only process sessions if they exist
    if (user.agentRuntimeSessions && Array.isArray(user.agentRuntimeSessions)) {
      weeklyUsageMinutes = user.agentRuntimeSessions
        .filter((session) => {
          const endTime = session.endTime as Date;
          return (
            endTime.getTime() >= sunday.getTime() &&
            endTime.getTime() < nextSunday.getTime()
          );
        })
        .reduce((acc, session) => acc + (session.loggedMinutes as number || 0), 0);
    }
    
    // Add minutes from ongoing sessions
    if (user.ongoingAgentRuntimeSessions && user.ongoingAgentRuntimeSessions.length > 0) {
      const ongoingUsageMinutes = user.ongoingAgentRuntimeSessions.reduce(
        (acc, session) => {
          const startTime = session.startTime as Date;
          return acc + differenceInMinutes(new Date(), startTime);
        },
        0
      );
      weeklyUsageMinutes += ongoingUsageMinutes;
    }
    
    return {
      success: true,
      data: {
        usageMinutes: weeklyUsageMinutes,
        billingPeriod: {
          start: sunday.toISOString(),
          end: nextSunday.toISOString()
        }
      }
    };
  } catch (error) {
    console.error("Error calculating subscription usage:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to calculate subscription usage",
    };
  }
}

/**
 * Updates invoice and user data after a subscription change
 * 
 * @param {string} subscriptionId - ID of the subscription that changed
 * @returns {Promise<SubscriptionResponse>} Updated subscription data
 */
export async function handleSubscriptionChange(
  subscriptionId: string
): Promise<SubscriptionResponse> {
  try {
    // Get updated subscription details
    const subscription = await StripeHelpers.getSubscriptionDetails(subscriptionId);
    
    if (!subscription.success) {
      throw new Error(subscription.error);
    }
    
    // Return updated data
    return {
      success: true,
      data: {
        subscription: subscription.data
      }
    };
  } catch (error) {
    console.error("Error handling subscription change:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update subscription information",
    };
  }
}

/**
 * Adds an additional agent to a subscription
 * 
 * @returns {Promise<SubscriptionResponse>} Result with checkout session details
 */
export async function addAdditionalAgent(): Promise<SubscriptionResponse> {
  try {
    const result = await StripeHelpers.createSubscriptionCheckout("ADDITIONAL_AGENT");
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    return {
      success: true,
      data: {
        sessionId: result.data?.id
      }
    };
  } catch (error) {
    console.error("Error adding additional agent:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to add additional agent",
    };
  }
}

/**
 * Removes an additional agent from a subscription
 * 
 * @param {string} subscriptionId - ID of the additional agent subscription to remove
 * @returns {Promise<SubscriptionResponse>} Result of the removal operation
 */
export async function removeAdditionalAgent(
  subscriptionId: string
): Promise<SubscriptionResponse> {
  try {
    const result = await StripeHelpers.suspendSubscription(subscriptionId);
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    return {
      success: true,
      data: {
        subscription: result.data
      }
    };
  } catch (error) {
    console.error("Error removing additional agent:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to remove additional agent",
    };
  }
} 