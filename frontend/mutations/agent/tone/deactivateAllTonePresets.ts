"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentsTable, db, eq, InferSelectModel, tonePresetsTable } from "@squib/db"
import logger from "@squib/logger"

export async function deactivateAllTonePresets(agentId: string) {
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
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(tonePresetsTable.agentId, agentId))

    logger.info("All tone presets deactivated successfully", { agentId })

    return { data: true, error: null }
  } catch (error) {
    logger.error("Error deactivating all tone presets", {
      error: error instanceof Error ? error.message : String(error),
      agentId,
    })
    return { data: null, error: "Failed to deactivate all tone presets" }
  }
}
