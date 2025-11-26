"use server"

import { getPlanSubscriptionMap } from "@/lib/flowglad-helpers"
import { Subscription } from "@/types/flowglad"
import logger from "@squib/logger"

export async function getPlanSubscriptionMapServer(): Promise<{
  data: Record<string, Subscription[]> | null
  error: string | null
}> {
  try {
    const planSubscriptionMap = await getPlanSubscriptionMap()
    return { data: planSubscriptionMap, error: null }
  } catch (error) {
    logger.error("[getPlanSubscriptionMapServer] Failed to get plan subscription map", { error })
    return { data: null, error: "Failed to get plan subscription map" }
  }
}
