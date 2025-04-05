import { z } from "zod"

export const SettingsAccountSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
})

export const SettingsSecuritySchema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(1),
  confirm_new_password: z.string().min(1),
})

export type SettingsAccount = z.infer<typeof SettingsAccountSchema>
export type SettingsSecurity = z.infer<typeof SettingsSecuritySchema>
