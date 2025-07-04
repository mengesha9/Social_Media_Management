import { actionsTable, agentErrorsTable, InferSelectModel } from "@squib/db"
import { AgentActionFilters } from "./analytics-provider"

type SupabaseActionInfo = InferSelectModel<typeof actionsTable> & {
  created_at: string
  updated_at: string
  agent_id: string
  rejection_reason: string | null
  post_at: string | null
}

type SupabaseErrorInfo = InferSelectModel<typeof agentErrorsTable> & {
  created_at: string
  user_id: string
  has_seen: boolean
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
    createdAt: new Date(payload.new.created_at + "Z"),
    updatedAt: new Date(payload.new.updated_at + "Z"),
    type: payload.new.type,
    data: payload.new.data,
    client: payload.new.client,
    agentId: payload.new.agent_id,
    status: payload.new.status,
    rejectionReason: payload.new.rejection_reason || null,
    postAt: payload.new.post_at ? new Date(payload.new.post_at + "Z") : null,
  }
}

export const parseSupabaseErrorPayload = (payload: RealtimeErrorPayload) => {
  return {
    id: payload.new.id,
    agentId: payload.new.agent_id,
    userId: payload.new.user_id,
    severity: payload.new.severity,
    data: payload.new.data,
    hasSeen: payload.new.has_seen,
    createdAt: new Date(payload.new.created_at + "Z"),
  }
}

// for supabase realtime connection
export const constructFilterString = (
  agentId: string,
  filters: AgentActionFilters
) => {
  const filterString = []
  if (filters.actionType.length > 0) {
    filterString.push(`type=in.(${filters.actionType.join(", ")})`)
  }
  if (filters.approvalState.length > 0) {
    filterString.push(`approval_state=in.(${filters.approvalState.join(", ")})`)
  }
  if (filters.startDate) {
    filterString.push(`created_at=gte.${filters.startDate.toISOString()}`)
  }
  if (filters.endDate) {
    filterString.push(`created_at=lte.${filters.endDate.toISOString()}`)
  }

  if (filterString.length > 0) {
    return `agent_id=eq.${agentId}&${filterString.join("&")}`
  }

  return `agent_id=eq.${agentId}`
}
