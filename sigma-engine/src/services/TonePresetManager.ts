import { db, tonePresetsTable, eq, and } from "@squib/db"
import { logger } from "@squib/logger"
import type { ToneLabel, ToneDistribution, PlatformOverrides } from "@squib/db"

export class TonePresetManager {
  async createPreset(params: {
    agentId: string
    name: string
    toneDistribution: ToneDistribution
    primaryTone: ToneLabel
    secondaryTone: ToneLabel
    platformOverrides?: PlatformOverrides
  }): Promise<string> {
    const total = Object.values(params.toneDistribution).reduce((sum, val) => sum + (val || 0), 0)
    if (Math.abs(total - 100) > 1) {
      throw new Error(`Tone distribution must sum to 100% (currently ${total}%)`)
    }

    const [preset] = await db
      .insert(tonePresetsTable)
      .values({
        agentId: params.agentId,
        name: params.name,
        toneDistribution: params.toneDistribution,
        primaryTone: params.primaryTone,
        secondaryTone: params.secondaryTone,
        platformOverrides: params.platformOverrides || {},
        isActive: true,
      })
      .returning({ id: tonePresetsTable.id })

    logger.info("Created tone preset", {
      agentId: params.agentId,
      presetId: preset.id,
      name: params.name,
    })

    return preset.id
  }

  async activatePreset(agentId: string, presetId: string): Promise<void> {
    await db
      .update(tonePresetsTable)
      .set({ isActive: false })
      .where(eq(tonePresetsTable.agentId, agentId))

    await db
      .update(tonePresetsTable)
      .set({ isActive: true, updatedAt: new Date() })
      .where(eq(tonePresetsTable.id, presetId))

    logger.info("Activated tone preset", { agentId, presetId })
  }

  async deactivateAllPresets(agentId: string): Promise<void> {
    await db
      .update(tonePresetsTable)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(tonePresetsTable.agentId, agentId))

    logger.info("Deactivated all tone presets", { agentId })
  }

  async getActivePreset(agentId: string) {
    try {
      logger.info("🔍 Querying for active tone preset", { agentId })
      
      const preset = await db.query.tonePresetsTable.findFirst({
        where: and(eq(tonePresetsTable.agentId, agentId), eq(tonePresetsTable.isActive, true)),
      })
      
      if (preset) {
        logger.info("✅ Active preset found", {
          agentId,
          presetId: preset.id,
          presetName: preset.name,
        })
      } else {
        logger.info("⚠️ No active preset found for agent", { agentId })
      }
      
      return preset
    } catch (error) {
      logger.error("❌ Failed to query active tone preset", {
        agentId,
        error: error instanceof Error ? error.message : String(error),
      })
      return undefined
    }
  }

  async getAllPresets(agentId: string) {
    return await db.query.tonePresetsTable.findMany({
      where: eq(tonePresetsTable.agentId, agentId),
    })
  }

  async deletePreset(presetId: string): Promise<void> {
    await db.delete(tonePresetsTable).where(eq(tonePresetsTable.id, presetId))
    logger.info("Deleted tone preset", { presetId })
  }
}


