import {
  agentQuietHoursStateTable,
  agentsTable,
  and,
  db,
  eq,
  inArray,
  userMetadataTable,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import type { QuietHoursConfig } from "../utils/timezone-utils"
import { getUsersInQuietHours, isInQuietHours } from "../utils/timezone-utils"
import type { AgentManager } from "./AgentManager"

export class QuietHoursService {
  private checkInterval: NodeJS.Timeout | null = null
  private readonly CHECK_INTERVAL_MS = 5 * 60 * 1000
  private agentManager: AgentManager
  private isProcessing = false

  constructor(agentManager: AgentManager) {
    this.agentManager = agentManager
  }

  async start(): Promise<void> {
    logger.info("QuietHoursService starting...")

    await this.checkAndEnforceQuietHours()

    this.checkInterval = setInterval(async () => {
      await this.checkAndEnforceQuietHours()
    }, this.CHECK_INTERVAL_MS)

    logger.info("QuietHoursService started successfully")
  }

  async stop(): Promise<void> {
    if (this.checkInterval) {
      clearInterval(this.checkInterval)
      this.checkInterval = null
    }
    logger.info("QuietHoursService stopped")
  }

  private async checkAndEnforceQuietHours(): Promise<void> {
    if (this.isProcessing) {
      return
    }

    this.isProcessing = true

    try {
      const usersInQuietHours = await getUsersInQuietHours()

      if (usersInQuietHours.length === 0) {
        await this.checkForResume()
        return
      }

      logger.info(`Found ${usersInQuietHours.length} users in quiet hours`)

      const agentsToStop = await db.query.agentsTable.findMany({
        where: and(
          eq(agentsTable.status, "running"),
          inArray(agentsTable.userId, usersInQuietHours),
        ),
      })

      logger.info(`Found ${agentsToStop.length} running agents to stop for quiet hours`)

      for (const agent of agentsToStop) {
        if (agent.userId) {
          await this.autoStopAgent(agent.id, agent.userId)
        }
      }

      await this.checkForResume()
    } catch (error) {
      logger.error("Error during quiet hours check:", error)
    } finally {
      this.isProcessing = false
    }
  }

  private async autoStopAgent(agentId: string, userId: string): Promise<void> {
    try {
      const existingState = await db.query.agentQuietHoursStateTable.findFirst({
        where: eq(agentQuietHoursStateTable.agentId, agentId),
      })

      if (existingState?.wasAutoStopped) {
        return
      }

      logger.info(`Auto-stopping agent ${agentId} for quiet hours`)

      await this.agentManager.stopAgent(agentId)

      const now = new Date()
      if (existingState) {
        await db
          .update(agentQuietHoursStateTable)
          .set({
            wasAutoStopped: true,
            statusBeforeQuietHours: "running",
            autoStoppedAt: now,
            lastQuietHoursStart: now,
            updatedAt: now,
          })
          .where(eq(agentQuietHoursStateTable.agentId, agentId))
      } else {
        await db.insert(agentQuietHoursStateTable).values({
          agentId,
          wasAutoStopped: true,
          statusBeforeQuietHours: "running",
          autoStoppedAt: now,
          lastQuietHoursStart: now,
        })
      }

      logger.info(`Agent ${agentId} auto-stopped successfully`)
    } catch (error) {
      logger.error(`Failed to auto-stop agent ${agentId}:`, error)
    }
  }

  private async checkForResume(): Promise<void> {
    try {
      const autoStoppedStates = await db
        .select({
          stateId: agentQuietHoursStateTable.id,
          agentId: agentQuietHoursStateTable.agentId,
          statusBeforeQuietHours: agentQuietHoursStateTable.statusBeforeQuietHours,
          userId: agentsTable.userId,
          quietHoursEnabled: userMetadataTable.quietHoursEnabled,
          quietHoursStart: userMetadataTable.quietHoursStart,
          quietHoursEnd: userMetadataTable.quietHoursEnd,
          timezone: userMetadataTable.timezone,
        })
        .from(agentQuietHoursStateTable)
        .innerJoin(agentsTable, eq(agentQuietHoursStateTable.agentId, agentsTable.id))
        .innerJoin(usersTable, eq(agentsTable.userId, usersTable.id))
        .innerJoin(userMetadataTable, eq(usersTable.id, userMetadataTable.userId))
        .where(eq(agentQuietHoursStateTable.wasAutoStopped, true))

      if (autoStoppedStates.length === 0) {
        return
      }

      for (const state of autoStoppedStates) {
        if (!state.userId) {
          continue
        }

        const config: QuietHoursConfig = {
          enabled: state.quietHoursEnabled,
          start: state.quietHoursStart,
          end: state.quietHoursEnd,
          timezone: state.timezone,
        }

        const inQuietHours = isInQuietHours(config)

        if (!inQuietHours && state.statusBeforeQuietHours === "running") {
          await this.autoResumeAgent(state.agentId)
        }
      }
    } catch (error) {
      logger.error("Error during resume check:", error)
    }
  }

  private async autoResumeAgent(agentId: string): Promise<void> {
    try {
      logger.info(`Auto-resuming agent ${agentId} after quiet hours`)

      await this.agentManager.startAgent(agentId, false)

      await db
        .update(agentQuietHoursStateTable)
        .set({
          wasAutoStopped: false,
          statusBeforeQuietHours: null,
          autoStoppedAt: null,
          lastQuietHoursEnd: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(agentQuietHoursStateTable.agentId, agentId))

      logger.info(`Agent ${agentId} auto-resumed successfully`)
    } catch (error) {
      logger.error(`Failed to auto-resume agent ${agentId}:`, error)
    }
  }

  async onManualStart(agentId: string): Promise<void> {
    try {
      await db
        .update(agentQuietHoursStateTable)
        .set({
          wasAutoStopped: false,
          statusBeforeQuietHours: null,
          updatedAt: new Date(),
        })
        .where(eq(agentQuietHoursStateTable.agentId, agentId))

      logger.info(`Cleared auto-stop flag for agent ${agentId} (manual start)`)
    } catch (error) {
      logger.error(`Failed to clear auto-stop flag for agent ${agentId}:`, error)
    }
  }

  async onManualStop(agentId: string): Promise<void> {
    try {
      const existingState = await db.query.agentQuietHoursStateTable.findFirst({
        where: eq(agentQuietHoursStateTable.agentId, agentId),
      })

      if (existingState && existingState.wasAutoStopped) {
        await db
          .update(agentQuietHoursStateTable)
          .set({
            statusBeforeQuietHours: "stopped",
            updatedAt: new Date(),
          })
          .where(eq(agentQuietHoursStateTable.agentId, agentId))

        logger.info(`Updated status for agent ${agentId} (manual stop during quiet hours)`)
      }
    } catch (error) {
      logger.error(`Failed to update status for agent ${agentId}:`, error)
    }
  }
}
