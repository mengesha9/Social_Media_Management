import { z } from "zod"

export const settingsTypeEnum = z.enum(["twitter", "linkedin", "reddit", "character"])

export const restartPreferenceEnum = z.enum(["now", "later", "auto"])

export const updateAgentSettingsSchema = z.object({
  agentId: z.string().uuid(),
  settingsType: settingsTypeEnum,
  settings: z.record(z.any()),
  restartPreference: restartPreferenceEnum.optional().default("auto"),
})

export const getPendingSettingsSchema = z.object({
  agentId: z.string().uuid(),
})

export const cancelPendingSettingsSchema = z.object({
  agentId: z.string().uuid(),
})

export const applyPendingSettingsNowSchema = z.object({
  agentId: z.string().uuid(),
})
