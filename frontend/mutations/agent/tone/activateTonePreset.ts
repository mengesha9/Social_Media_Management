"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentsTable, db, eq, InferSelectModel, tonePresetsTable } from "@squib/db"
import logger from "@squib/logger"

export async function activateTonePreset(agentId: string, presetId: string) {
  try {
    // Verify user owns this agent
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !user) {
      return { data: null, error: "Unauthorized" }
    }

    const ownsAgent = user.agents.some(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )
    if (!ownsAgent) {
      return { data: null, error: "Agent not found" }
    }

    // Deactivate all presets for this agent
    await db
      .update(tonePresetsTable)
      .set({ isActive: false })
      .where(eq(tonePresetsTable.agentId, agentId))

    // Activate the selected preset
    await db
      .update(tonePresetsTable)
      .set({ isActive: true, updatedAt: new Date() })
      .where(eq(tonePresetsTable.id, presetId))

    logger.info("Tone preset activated successfully", {
      agentId,
      presetId,
    })

    return { data: true, error: null }
  } catch (error) {
    logger.error("Error activating tone preset", {
      error: error instanceof Error ? error.message : String(error),
      agentId,
      presetId,
    })
    return { data: null, error: "Failed to activate tone preset" }
  }
}
