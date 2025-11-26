"use server"

import { getPlanAgentMap } from "@/lib/flowglad-helpers"
import { BaseAgentInfo } from "@/types/agent"
import logger from "@squib/logger"

export async function getPlanAgentMapServer(): Promise<{
  data: Record<string, BaseAgentInfo[]> | null
  error: string | null
}> {
  try {
    const planAgentMap = await getPlanAgentMap()
    return { data: planAgentMap, error: null }
  } catch (error) {
    logger.error("[getPlanAgentMapServer] Failed to get plan agent map", { error })
    return { data: null, error: "Failed to get plan agent map" }
  }
}
