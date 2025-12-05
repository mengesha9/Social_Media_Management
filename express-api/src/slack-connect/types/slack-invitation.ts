import { z } from "zod"

export const invitationSchema = z
  .object({
    email: z.string().email().optional(),
    slackUserId: z.string().optional(),
    userId: z.string().uuid(),
    additionalUsers: z
      .array(
        z
          .object({
            email: z.string().email().optional(),
            slackUserId: z.string().optional(),
          })
          .refine((data) => data.email || data.slackUserId, {
            message: "Either email or slackUserId must be provided",
          }),
      )
      .optional(),
    sendWelcomeMessage: z.boolean().optional().default(false),
    welcomeMessage: z.string().optional(),
  })
  .refine((data) => data.email || data.slackUserId, {
    message: "Either email or slackUserId must be provided",
  })

export type InvitationData = z.infer<typeof invitationSchema>

export interface InvitationResult {
  success: boolean
  invitationId?: string
  channelName?: string
  error?: string
}

export interface SlackConnectConfig {
  slackToken: string
  workspaceId: string
}

export interface UserInfo {
  id: string
  firstName?: string
  fullName?: string
  email?: string
}
