const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

if (!GO_API_URL) {
  throw new Error("NEXT_PUBLIC_GO_API_URL is not set")
}

// export const GO_RESTART_AGENT_URL = (agentId: string) => `${GO_API_URL}/sigma/restart/${agentId}`

// export const AGENT_API_START_URL = (agentId: string) => `${GO_API_URL}/sigma/start/${agentId}`
// export const AGENT_API_STOP_URL = (agentId: string) => `${GO_API_URL}/sigma/stop/${agentId}`

// export const AGENT_API_VALIDATE_TWITTER_CREDENTIALS_URL = `${GO_API_URL}/sigma/validate-credentials`

// Migrated to tRPC - use trpc.actions.approve, trpc.actions.updateStatus, etc.
// export const AGENT_ACTION_APPROVE_URL = (actionId: string) =>
//   `${GO_API_URL}/sigma/approve/${actionId}`

// export const AGENT_ACTION_REJECT_URL = (actionId: string) =>
//   `${GO_API_URL}/sigma/reject/${actionId}`

// export const AGENT_ACTION_FLAG_URL = (actionId: string) => `${GO_API_URL}/sigma/flag/${actionId}`

// export const AGENT_ACTION_RESOLVE_FLAG_URL = (actionId: string) =>
//   `${GO_API_URL}/sigma/flag/${actionId}/resolve`

// export const AGENT_ACTION_CANCEL_URL = (actionId: string) =>
//   `${GO_API_URL}/actions/${actionId}/cancel`

// export const AGENT_ACTION_REGENERATE_URL = (actionId: string) =>
//   `${GO_API_URL}/actions/${actionId}/regenerate`

export const CREATE_NEW_CHARACTER_URL = `${GO_API_URL}/delta/create`
export const UPDATE_CHARACTER_URL = `${GO_API_URL}/delta/update`

export const AGENT_START_FEEDBACK_REFINEMENT_URL = `${GO_API_URL}/sigma/onboarding/process-feedback`

// Migrated to tRPC - use trpc.delta.generateImageSummary
// export const AGENT_GENERATE_IMAGE_SUMMARY_URL = `${GO_API_URL}/delta/generate-image-summary`

// Migrated to tRPC - use trpc.delta.generateDocumentSummary
// export const AGENT_GENERATE_DOCUMENT_SUMMARY_URL = `${GO_API_URL}/delta/generate-document-summary`

// export const CREATE_POST_URL = `${GO_API_URL}/sigma/create-post`

// export const GENERATE_REPLY_VARIATIONS_URL = `${GO_API_URL}/sigma/generate-reply-variations`

// export const GENERATE_QUOTE_VARIATIONS_URL = `${GO_API_URL}/sigma/generate-quote-variations`

export const REWRITE_TEXT_URL = `${GO_API_URL}/sigma/rewrite-text`

export const AGENT_CADENCE_URL = (agentId: string) => `/api/cadence/${agentId}`
export const AGENT_CADENCE_RECOMPUTE_URL = (agentId: string) => `/api/cadence/${agentId}/recompute`

export const CALENDAR_ENTRIES_URL = `/api/calendar/entries`
export const CALENDAR_ENTRY_URL = (entryId: string) => `/api/calendar/entries/${entryId}`
export const CALENDAR_ENTRY_APPROVE_URL = (entryId: string) =>
  `/api/calendar/entries/${entryId}/approve`
export const CALENDAR_ENTRY_REJECT_URL = (entryId: string) =>
  `/api/calendar/entries/${entryId}/reject`
export const CALENDAR_ENTRY_SCHEDULE_URL = (entryId: string) =>
  `/api/calendar/entries/${entryId}/schedule`
export const CALENDAR_ENTRY_GENERATE_URL = (entryId: string) =>
  `/api/calendar/entries/${entryId}/generate`
export const CALENDAR_CLEAR_URL = `/api/calendar/clear`
export const CALENDAR_EXPORT_CSV_URL = `/api/calendar/export/csv`
export const CALENDAR_EXPORT_PDF_URL = `/api/calendar/export/pdf`
export const CALENDAR_AUTO_SCHEDULE_URL = `/api/calendar/auto-schedule`
