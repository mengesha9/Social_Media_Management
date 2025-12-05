"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  agentsTable,
  db,
  eq,
  InferSelectModel,
  tonePresetsTable,
  type ToneDistribution,
  type ToneLabel,
} from "@squib/db"
import logger from "@squib/logger"

type CreateTonePresetParams = {
  agentId: string
  name: string
  primaryTone: ToneLabel
  secondaryTone: ToneLabel
  toneDistribution: ToneDistribution
  platformOverrides?: {
    twitter?: ToneDistribution
    linkedin?: ToneDistribution
    reddit?: ToneDistribution
  }
}

const MAX_PRESETS_PER_AGENT = 3

export async function createTonePreset({
  agentId,
  name,
  primaryTone,
  secondaryTone,
  toneDistribution,
  platformOverrides = {},
}: CreateTonePresetParams) {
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

    // Check if agent already has maximum number of presets
    const existingPresets = await db
      .select()
      .from(tonePresetsTable)
      .where(eq(tonePresetsTable.agentId, agentId))

    if (existingPresets.length >= MAX_PRESETS_PER_AGENT) {
      return {
        data: null,
        error: `Maximum of ${MAX_PRESETS_PER_AGENT} presets reached. Delete a preset to create a new one.`,
      }
    }

    // Validate tone distribution sums to 100
    const total = Object.values(toneDistribution).reduce((sum, val) => sum + (val || 0), 0)
    if (Math.abs(total - 100) > 1) {
      return { data: null, error: "Tone distribution must sum to 100%" }
    }

    // Insert the new preset
    const [preset] = await db
      .insert(tonePresetsTable)
      .values({
        agentId,
        name,
        primaryTone,
        secondaryTone,
        toneDistribution,
        platformOverrides,
        isActive: false,
      })
      .returning()

    logger.info("Tone preset created successfully", {
      agentId,
      presetId: preset.id,
      name,
    })

    return { data: preset, error: null }
  } catch (error) {
    logger.error("Error creating tone preset", {
      error: error instanceof Error ? error.message : String(error),
      agentId,
      name,
    })
    return { data: null, error: "Failed to create tone preset" }
  }
}
