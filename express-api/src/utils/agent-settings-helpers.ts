import {
  agentPendingSettingsTable,
  agentSettingsTable,
  agentsTable,
  and,
  charactersTable,
  db,
  eq,
  LinkedinAgentSettings,
  TwitterAgentSettings,
} from "@squib/db"
import logger from "@squib/logger"

export type AgentStatus = "stopped" | "running" | "starting"
export type SettingsType = "twitter" | "linkedin" | "reddit" | "character"

export interface CanUpdateSettingsResult {
  canUpdate: boolean
  agentStatus: AgentStatus
  requiresRestart: boolean
  message?: string
}

export async function canUpdateSettings(agentId: string): Promise<CanUpdateSettingsResult> {
  try {
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent) {
      return {
        canUpdate: false,
        agentStatus: "stopped",
        requiresRestart: false,
        message: "Agent not found",
      }
    }

    const agentStatus = agent.status as AgentStatus

    if (agentStatus === "starting") {
      return {
        canUpdate: true,
        agentStatus: "starting",
        requiresRestart: false,
        message: "Settings will be queued and applied on next start",
      }
    }

    if (agentStatus === "running") {
      return {
        canUpdate: true,
        agentStatus: "running",
        requiresRestart: true,
        message: "Agent is running. Restart required to apply changes.",
      }
    }

    return {
      canUpdate: true,
      agentStatus: "stopped",
      requiresRestart: false,
      message: "Settings will be saved and applied on next start",
    }
  } catch (error) {
    logger.error("Failed to check if agent can update settings", { agentId, error })
    return {
      canUpdate: false,
      agentStatus: "stopped",
      requiresRestart: false,
      message: "Failed to check agent status",
    }
  }
}

export async function queueSettingsForNextStart(
  agentId: string,
  settingsType: SettingsType,
  settings: Record<string, any>,
): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const existing = await tx.query.agentPendingSettingsTable.findMany({
        where: and(
          eq(agentPendingSettingsTable.agentId, agentId),
          eq(agentPendingSettingsTable.settingsType, settingsType),
          eq(agentPendingSettingsTable.status, "pending"),
        ),
      })

      if (existing.length > 0) {
        await tx
          .update(agentPendingSettingsTable)
          .set({ status: "cancelled" })
          .where(
            and(
              eq(agentPendingSettingsTable.agentId, agentId),
              eq(agentPendingSettingsTable.settingsType, settingsType),
              eq(agentPendingSettingsTable.status, "pending"),
            ),
          )
      }

      await tx.insert(agentPendingSettingsTable).values({
        agentId,
        settingsType,
        settings,
        status: "pending",
      })
    })

    logger.info("Settings queued for next agent start", { agentId, settingsType })
  } catch (error) {
    logger.error("Failed to queue settings for next start", { agentId, settingsType, error })
    throw error
  }
}

export async function applyPendingSettings(agentId: string): Promise<void> {
  try {
    const pendingSettings = await db.query.agentPendingSettingsTable.findMany({
      where: and(
        eq(agentPendingSettingsTable.agentId, agentId),
        eq(agentPendingSettingsTable.status, "pending"),
      ),
    })

    if (pendingSettings.length === 0) {
      return
    }

    logger.info("Applying pending settings", { agentId, count: pendingSettings.length })

    for (const pending of pendingSettings) {
      if (pending.settingsType === "character") {
        const agent = await db.query.agentsTable.findFirst({
          where: eq(agentsTable.id, agentId),
        })

        if (agent?.characterId) {
          await db
            .update(charactersTable)
            .set(pending.settings as any)
            .where(eq(charactersTable.id, agent.characterId))

          logger.info("Applied pending character settings", {
            agentId,
            characterId: agent.characterId,
          })
        }
      } else {
        const agentSettings = await db.query.agentSettingsTable.findFirst({
          where: eq(agentSettingsTable.agentId, agentId),
        })

        if (agentSettings) {
          const currentSettings = agentSettings.settings as Record<string, any>
          const newSettings = pending.settings as Record<string, any>

          const updatedSettings = {
            ...currentSettings,
            ...newSettings,
          } as TwitterAgentSettings | LinkedinAgentSettings

          await db
            .update(agentSettingsTable)
            .set({ settings: updatedSettings })
            .where(eq(agentSettingsTable.agentId, agentId))

          logger.info("Applied pending agent settings", {
            agentId,
            settingsType: pending.settingsType,
          })
        }
      }

      await db
        .update(agentPendingSettingsTable)
        .set({
          status: "applied",
          appliedAt: new Date(),
        })
        .where(eq(agentPendingSettingsTable.id, pending.id))
    }

    await db
      .delete(agentPendingSettingsTable)
      .where(
        and(
          eq(agentPendingSettingsTable.agentId, agentId),
          eq(agentPendingSettingsTable.status, "applied"),
        ),
      )

    logger.info("Pending settings applied and cleaned up", { agentId })
  } catch (error) {
    logger.error("Failed to apply pending settings", { agentId, error })
    throw error
  }
}

export async function getPendingSettings(agentId: string) {
  try {
    const pendingSettings = await db.query.agentPendingSettingsTable.findMany({
      where: and(
        eq(agentPendingSettingsTable.agentId, agentId),
        eq(agentPendingSettingsTable.status, "pending"),
      ),
    })

    return pendingSettings
  } catch (error) {
    logger.error("Failed to get pending settings", { agentId, error })
    return []
  }
}

export async function cancelPendingSettings(agentId: string): Promise<void> {
  try {
    await db
      .delete(agentPendingSettingsTable)
      .where(
        and(
          eq(agentPendingSettingsTable.agentId, agentId),
          eq(agentPendingSettingsTable.status, "pending"),
        ),
      )

    logger.info("Deleted pending settings", { agentId })
  } catch (error) {
    logger.error("Failed to delete pending settings", { agentId, error })
    throw error
  }
}
