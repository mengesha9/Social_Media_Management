"use server"

import { getSubscriptionIdCancellableAgentMap } from "@/lib/flowglad-helpers"
import { BaseAgentInfo } from "@/types/agent"
import logger from "@squib/logger"

export async function getSubscriptionIdCancellableAgentMapServer(): Promise<{
  data: Record<string, BaseAgentInfo[]> | null
  error: string | null
}> {
  try {
    const subscriptionIdCancellableAgentMap = await getSubscriptionIdCancellableAgentMap()
    return { data: subscriptionIdCancellableAgentMap, error: null }
  } catch (error) {
    logger.error(
      "[getSubscriptionIdCancellableAgentMapServer] Failed to get subscription id cancellable agent map",
      { error },
    )
    return { data: null, error: "Failed to get subscription id cancellable agent map" }
  }
}
