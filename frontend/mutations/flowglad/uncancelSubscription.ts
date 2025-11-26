"use server"

import logger from "@squib/logger"

/**
 * Server action to uncancel a Flowglad subscription.
 * This removes the scheduled cancellation from a subscription.
 */
export async function uncancelSubscription(subscriptionId: string) {
  try {
    const apiKey = process.env.FLOWGLAD_SECRET_KEY
    if (!apiKey) {
      throw new Error("FLOWGLAD_SECRET_KEY not configured")
    }

    const apiUrl = process.env.FLOWGLAD_API_URL || "https://app.flowglad.com"

    const response = await fetch(`${apiUrl}/api/v1/subscriptions/${subscriptionId}/uncancel`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      logger.error("[uncancelSubscription] Failed to uncancel subscription", {
        status: response.status,
        error: errorText,
        subscriptionId,
      })
      return {
        success: false,
        error: `Failed to uncancel subscription: ${response.status}`,
      }
    }

    const result = await response.json()
    logger.info("[uncancelSubscription] Successfully uncancelled subscription", {
      subscriptionId,
    })

    return {
      success: true,
      data: result,
    }
  } catch (error) {
    logger.error("[uncancelSubscription] Error uncancelling subscription", {
      error,
      subscriptionId,
    })
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
