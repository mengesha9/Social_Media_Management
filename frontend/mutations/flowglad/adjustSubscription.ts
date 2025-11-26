"use server"

import logger from "@squib/logger"
import { SubscriptionAdjustment } from "@/types/flowglad"
/**
 * Server action to adjust a Flowglad subscription by adding metadata.
 * This updates the subscription item with agent information.
 */
export async function adjustSubscriptionMetadata(
  subscriptionId: string,
  adjustment: SubscriptionAdjustment,
) {
  try {
    const apiKey = process.env.FLOWGLAD_SECRET_KEY
    if (!apiKey) {
      throw new Error("FLOWGLAD_SECRET_KEY not configured")
    }

    const apiUrl = process.env.FLOWGLAD_API_URL || "https://app.flowglad.com"

    const response = await fetch(`${apiUrl}/api/v1/subscriptions/${subscriptionId}/adjust`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ adjustment }),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      logger.error("[adjustSubscriptionMetadata] Failed to adjust subscription", {
        status: response.status,
        error: errorText,
        subscriptionId,
      })
      return {
        success: false,
        error: `Failed to adjust subscription: ${response.status}`,
      }
    }

    const result = await response.json()
    logger.info("[adjustSubscriptionMetadata] Successfully adjusted subscription", {
      subscriptionId,
      adjustment,
    })

    return {
      success: true,
      data: result,
    }
  } catch (error) {
    logger.error("[adjustSubscriptionMetadata] Error adjusting subscription", {
      error,
      subscriptionId,
    })
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
