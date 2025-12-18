import type { ActionClassification, AgentClient } from "@squib/db"

export type SchedulingMode = "authentic" | "engagement_max"

export type AutoScheduleRequest = {
  agentId: string
  durationWeeks?: number
  mode?: SchedulingMode
  platform?: AgentClient
}

export type PendingActionWithClassification = {
  id: string
  agentId: string
  client: AgentClient
  type: string
  status: string
  data: any
  classification?: ActionClassification | null
}

export type Slot = {
  scheduledAt: Date
  type: "original" | "reply" | "comment" | "repost" | "engagement"
}

export const DEFAULT_DURATION_WEEKS = 4
export const MINUTES_BETWEEN_SLOTS = 90
export const SYNC_GENERATION_THRESHOLD = 2 // weeks
export const MAX_SYNC_POSTS = 20 // Maximum posts to generate synchronously
export const MAX_POSTS_PER_WEEK_FOR_TESTING = 3 // Cap posts per week for testing (1-3 posts)

export const DAY_MAP: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
}
