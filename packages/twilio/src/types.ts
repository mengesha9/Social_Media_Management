import { z } from "zod"
import { InferSelectModel, actionsTable } from "@squib/db"

export const smsResponseSchema = z.enum(["y", "yes", "n", "no", "e", "edit"])
export const scheduleTypeSchema = z.enum(["i", "instant", "a", "ai", "s", "schedule"])

export type SMSResponse = z.infer<typeof smsResponseSchema>
export type ScheduleType = z.infer<typeof scheduleTypeSchema>

export interface SMSConversationState {
  actionId: string
  stage: "approval" | "scheduling" | "schedule_time" | "editing" | "completed"
  previousMessage?: string
  schedulingType?: ScheduleType
}

export interface TwilioConfig {
  accountSid: string
  authToken: string
  phoneNumber: string
  webhookUrl: string
}

export interface ActionNotification {
  action: InferSelectModel<typeof actionsTable>
  agentName: string
  userPhone: string
  content: string
}

export interface SMSMessage {
  to: string
  from: string
  body: string
  statusCallback?: string
}

export interface IncomingSMS {
  From: string
  To: string
  Body: string
  MessageSid: string
  AccountSid: string
  NumMedia?: string
  MediaUrl0?: string
  MediaContentType0?: string
}