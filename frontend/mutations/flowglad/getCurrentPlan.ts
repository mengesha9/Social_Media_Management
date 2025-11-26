"use server"

import { getCurrentPlan } from "@/lib/flowglad-helpers"
import logger from "@squib/logger"

export async function getCurrentPlanServer(): Promise<{
  data: string | null
  error: string | null
}> {
  try {
    const plan = await getCurrentPlan()
    return { data: plan, error: null }
  } catch (error) {
    logger.error("[getCurrentPlanServer] Failed to get current plan", { error })
    return { data: null, error: "Failed to get current plan" }
  }
}
