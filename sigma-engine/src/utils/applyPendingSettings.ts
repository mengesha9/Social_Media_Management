import {
  agentPendingSettingsTable,
  agentSettingsTable,
  agentsTable,
  and,
  charactersTable,
  db,
  eq,
} from "@squib/db"
import logger from "@squib/logger"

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

    logger.info("Applying pending settings before agent start", {
      agentId,
      count: pendingSettings.length,
    })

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
          } as any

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

    logger.info("Pending settings applied and cleaned up before agent start", { agentId })
  } catch (error) {
    logger.error("Failed to apply pending settings", { agentId, error })
  }
}
