import { z } from "zod"

export const phoneNumberSchema = z
  .string()
  .regex(
    /^\+[1-9]\d{1,14}$/,
    "Phone number must be in international format (e.g., +1 (555) 123-4567)",
  )

export const updateSmsSettingsSchema = z.object({
  agentId: z.string().uuid(),
  enabled: z.boolean(),
  phoneNumbers: z.array(phoneNumberSchema).max(5, "Maximum 5 phone numbers allowed"),

  notifyPost: z.boolean().optional(),
  notifyReply: z.boolean().optional(),
  notifyQuote: z.boolean().optional(),
  notifyRepost: z.boolean().optional(),
  notifyLike: z.boolean().optional(),
  notifyDm: z.boolean().optional(),

  notifyLinkedinPost: z.boolean().optional(),
  notifyLinkedinReply: z.boolean().optional(),
  notifyLinkedinLike: z.boolean().optional(),
  notifyLinkedinRepost: z.boolean().optional(),

  notifyRedditPost: z.boolean().optional(),
  notifyRedditComment: z.boolean().optional(),
  notifyRedditUpvote: z.boolean().optional(),
  notifyRedditDownvote: z.boolean().optional(),
})

export const getSmsSettingsSchema = z.object({
  agentId: z.string().uuid(),
})

export const twilioWebhookSchema = z.object({
  MessageSid: z.string(),
  From: z.string(),
  To: z.string(),
  Body: z.string(),
  NumMedia: z.string().optional(),
  AccountSid: z.string().optional(),
})

export const smsResponseTypeSchema = z.enum(["approve", "reject", "regenerate", "link", "unknown"])

export type UpdateSmsSettingsInput = z.infer<typeof updateSmsSettingsSchema>
export type GetSmsSettingsInput = z.infer<typeof getSmsSettingsSchema>
export type TwilioWebhookPayload = z.infer<typeof twilioWebhookSchema>
export type SmsResponseType = z.infer<typeof smsResponseTypeSchema>
