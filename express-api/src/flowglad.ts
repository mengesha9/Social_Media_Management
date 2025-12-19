import Flowglad from "@flowglad/node"
import logger from "@squib/logger"

// Singleton instance
let flowgladClient: Flowglad | null = null

export function getFlowgladClient(): Flowglad {
  if (!flowgladClient) {
    const apiKey = process.env.FLOWGLAD_SECRET_KEY

    if (!apiKey) {
      logger.error("FLOWGLAD_SECRET_KEY not set")
      throw new Error("FLOWGLAD_SECRET_KEY environment variable is required")
    }

    flowgladClient = new Flowglad({ apiKey })
    logger.info("Flowglad client initialized")
  }

  return flowgladClient
}

type Result<T> =
  | {
      ok: true
      data: T
    }
  | {
      ok: false
      error: string
    }

type AgentPlanType = "standard" | "premium" | "agency" | null

export interface AgentEligibilityResult {
  eligible: boolean
  error?: string
  planType?: AgentPlanType
  concurrentLimit?: number
  runningCount?: number
}
