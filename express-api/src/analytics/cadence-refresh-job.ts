import { db, agentsTable, eq } from "@squib/db"
import logger from "@squib/logger"
import { recomputeCadenceSnapshot, type AgentClient } from "./cadence-service"

const DEFAULT_REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000 // once per day

let cadenceRefreshInterval: NodeJS.Timeout | null = null

async function refreshAllCadenceSnapshots() {
  try {
    const agents = await db
      .select({
        id: agentsTable.id,
        client: agentsTable.client,
        status: agentsTable.status,
      })
      .from(agentsTable)
      .where(eq(agentsTable.status, "running"))

    if (agents.length === 0) {
      logger.info("Cadence refresh: no active agents to refresh")
      return
    }

    logger.info(`Cadence refresh: recomputing snapshots for ${agents.length} agents`)

    await Promise.allSettled(
      agents.map(async (agent) => {
        try {
          await recomputeCadenceSnapshot(agent.id, agent.client as AgentClient)
        } catch (error) {
          logger.warn("Failed to refresh cadence snapshot for agent", {
            agentId: agent.id,
            platform: agent.client,
            error,
          })
        }
      }),
    )
  } catch (error) {
    logger.error("Cadence refresh job failed", { error })
  }
}

export function startCadenceRefreshJob() {
  const enabled = process.env.ENABLE_CADENCE_REFRESH_CRON === "true"
  if (!enabled) {
    logger.info("Cadence refresh cron disabled (set ENABLE_CADENCE_REFRESH_CRON=true to enable)")
    return
  }

  const intervalMs = Number(process.env.CADENCE_REFRESH_INTERVAL_MS ?? DEFAULT_REFRESH_INTERVAL_MS)
  if (Number.isNaN(intervalMs) || intervalMs <= 0) {
    logger.warn("Invalid CADENCE_REFRESH_INTERVAL_MS; using default one-day cadence")
  }

  refreshAllCadenceSnapshots().catch((error) => {
    logger.error("Initial cadence refresh run failed", { error })
  })

  cadenceRefreshInterval = setInterval(() => {
    refreshAllCadenceSnapshots().catch((error) => {
      logger.error("Cadence refresh interval run failed", { error })
    })
  }, intervalMs)

  logger.info(
    `Cadence refresh cron started (interval: ${(intervalMs / (60 * 60 * 1000)).toFixed(1)} hours)`,
  )
}

export function stopCadenceRefreshJob() {
  if (cadenceRefreshInterval) {
    clearInterval(cadenceRefreshInterval)
    cadenceRefreshInterval = null
    logger.info("Cadence refresh cron stopped")
  }
}

