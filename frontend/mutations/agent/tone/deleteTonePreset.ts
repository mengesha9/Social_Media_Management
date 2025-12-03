"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentsTable, db, eq, InferSelectModel, tonePresetsTable } from "@squib/db"
import logger from "@squib/logger"

export async function deleteTonePreset(presetId: string) {
  try {
    // Verify user owns the agent associated with this preset
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !user) {
      return { data: null, error: "Unauthorized" }
    }

    // Get the preset to check ownership
    const preset = await db.query.tonePresetsTable.findFirst({
      where: eq(tonePresetsTable.id, presetId),
    })

    if (!preset) {
      return { data: null, error: "Preset not found" }
    }

    const ownsAgent = user.agents.some(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === preset.agentId,
    )
    if (!ownsAgent) {
      return { data: null, error: "Unauthorized" }
    }

    // Delete the preset
    await db.delete(tonePresetsTable).where(eq(tonePresetsTable.id, presetId))

    return { data: true, error: null }
  } catch (error) {
    logger.error("Error deleting tone preset", {
      error: error instanceof Error ? error.message : String(error),
      presetId,
    })
    return { data: null, error: "Failed to delete tone preset" }
  }
}
