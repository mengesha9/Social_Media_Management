import { agentsTable, charactersTable } from "@/db/schema"

import { InferSelectModel } from "drizzle-orm"
import { z } from "zod"
import {
  buildSchema,
  inspirationSchema,
  profileSchema,
  settingsSchema,
  socialSchema,
  twitterUsernameSchema,
  voiceSchema,
} from "../schemas"


export const validateTwitterUsername = (
  username: string
): {
  valid: boolean
  error?: string
} => {
  const result = twitterUsernameSchema.safeParse(username)
  if (result.success) {
    return { valid: true }
  } else {
    return {
      valid: false,
      error: result.error.errors[0]?.message || "Invalid Twitter username",
    }
  }
}

export type BuildSchema = z.infer<typeof buildSchema>

export type SocialSchema = z.infer<typeof socialSchema>
export type ProfileSchema = z.infer<typeof profileSchema>
export type VoiceSchema = z.infer<typeof voiceSchema>
export type SettingsSchema = z.infer<typeof settingsSchema>
export type InspirationSchema = z.infer<typeof inspirationSchema>

export type CharacterSchema = InferSelectModel<typeof charactersTable>
export type AgentSchema = InferSelectModel<typeof agentsTable>
