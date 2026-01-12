import { pgEnum } from "drizzle-orm/pg-core"

export const agentClientEnum = pgEnum("agent_client", ["twitter", "linkedin", "reddit"])

export const actionStatusEnum = pgEnum("status", [
  "rejected",
  "pending",
  "scheduled",
  "approved",
  "failed",
  "flagged",
])

export const actionTypeEnum = pgEnum("action_type", [
  "post",
  "quote",
  "reply",
  "like",
  "repost",
  "comment",
  "upvote",
  "downvote",
  "dm",
])

export const memoryTypeEnum = pgEnum("memory_type", [
  "message",
  "post",
  "interaction",
  "knowledge",
  "system",
])

export const agentUserLogsLevelEnum = pgEnum("agent_user_logs_level", [
  "error",
  "warn",
  "info",
  "other",
])

export const agentStatusEnum = pgEnum("agent_status", ["stopped", "running", "starting"])

export const linkedinScrapeJobStatusEnum = pgEnum("linkedin_scrape_job_status", [
  "running",
  "completed",
  "failed",
  "rate_limited",
])

export const linkedinScrapeLogLevelEnum = pgEnum("linkedin_scrape_log_level", [
  "info",
  "warn",
  "error",
])

// Review feedback enums
export const reviewFeedbackTypeEnum = pgEnum("review_feedback_type", [
  "comment",
  "approved",
  "rejected",
])

export const reviewLinkStatusEnum = pgEnum("review_link_status", [
  "active",
  "revoked",
  "expired",
  "completed",
])

export const pendingSettingsStatusEnum = pgEnum("pending_settings_status", [
  "pending",
  "applied",
  "cancelled",
])

export const settingsTypeEnum = pgEnum("settings_type", [
  "twitter",
  "linkedin",
  "reddit",
  "character",
])
