import { actionsTable, agentUserLogsTable, InferSelectModel } from "@squib/db"

type SupabaseActionInfo = InferSelectModel<typeof actionsTable> & {
  created_at: string
  updated_at: string
  agent_id: string
  rejection_reason: string | null
  post_at: string | null
  flagged_by: string | null
  flagged_at: string | null
  flag_reason: string | null
}

type SupabaseErrorInfo = InferSelectModel<typeof agentUserLogsTable> & {
  created_at: string
  agent_id: string
}

export interface RealtimePayload {
  commit_timestamp: string
  errors:
    | {
        message: string
        details?: string
        hint?: string
        code?: string
      }[]
    | null
  eventType: "INSERT" | "UPDATE"
  new: SupabaseActionInfo
  old: {
    id: string
  }
  schema: string
  table: string
}

export interface RealtimeErrorPayload {
  commit_timestamp: string
  errors:
    | {
        message: string
        details?: string
        hint?: string
        code?: string
      }[]
    | null
  eventType: "INSERT" | "UPDATE"
  new: SupabaseErrorInfo
  old: {
    id: string
  }
  schema: string
  table: string
}

export const parseSupabasePayload = (payload: RealtimePayload) => {
  return {
    id: payload.new.id,
    createdAt: new Date(new Date(payload.new.created_at + "Z").getTime() - 2000),
    updatedAt: new Date(new Date(payload.new.updated_at + "Z").getTime() - 2000),
    type: payload.new.type,
    data: payload.new.data,
    client: payload.new.client,
    agentId: payload.new.agent_id,
    status: payload.new.status,
    rejectionReason: payload.new.rejection_reason || null,
    postAt: payload.new.post_at
      ? new Date(payload.new.post_at + "Z")
      : null,
    flaggedBy: payload.new.flagged_by,
    flagReason: payload.new.flag_reason || null,
    flaggedAt: payload.new.flagged_at ? new Date(payload.new.flagged_at + "Z") : null,
  }
}

export const parseSupabaseErrorPayload = (payload: RealtimeErrorPayload) => {
  return {
    id: payload.new.id,
    agentId: payload.new.agent_id,
    level: payload.new.level as "error" | "warn" | "info" | "other",
    data: payload.new.data,
    createdAt: new Date(payload.new.created_at + "Z"),
  }
}
