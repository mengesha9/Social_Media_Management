"use server"

import { getAgentCreationCount } from "@/lib/flowglad-helpers"
import logger from "@squib/logger"

export async function getAgentCreationCountServer(): Promise<{
  data: {
    totalAgentsCreated: number
    totalEngagementOnlyCreated: number
    totalFullAccessCreated: number
  } | null
  error: string | null
}> {
  try {
    const counts = await getAgentCreationCount()
    return { data: counts, error: null }
  } catch (error) {
    logger.error("[getAgentCreationCount] Failed to compute agent totals", { error })
    return { data: null, error: "Failed to compute agent totals" }
  }
}
