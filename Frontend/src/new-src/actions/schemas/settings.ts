import { z } from "zod"

/**
 * Schema for updating user account information
 *
 * @property {string} name - User's full name
 * @property {string} email - User's email address
 */
export const SettingsAccountSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
})

/**
 * Schema for updating user security settings
 *
 * @property {string} current_password - Current user password
 * @property {string} new_password - New password
 * @property {string} confirm_new_password - Confirm new password
 */
export const SettingsSecuritySchema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(1),
  confirm_new_password: z.string().min(1),
})

export type SettingsAccount = z.infer<typeof SettingsAccountSchema>
export type SettingsSecurity = z.infer<typeof SettingsSecuritySchema>
