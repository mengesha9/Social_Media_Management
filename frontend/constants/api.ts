const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

if (!GO_API_URL) {
  throw new Error("NEXT_PUBLIC_GO_API_URL is not set")
}

export const GO_RESTART_AGENT_URL = (agentId: string) => `${GO_API_URL}/sigma/restart/${agentId}`

export const AGENT_ADMIN_STATUS_URL = `${GO_API_URL}/admin/agent-status`

export const AGENT_ADMIN_START_URL = (agentId: string) =>
  `${GO_API_URL}/admin/start-agent/${agentId}`
export const AGENT_ADMIN_STOP_URL = (agentId: string) => `${GO_API_URL}/admin/stop-agent/${agentId}`

export const AGENT_API_START_URL = (agentId: string) => `${GO_API_URL}/sigma/start/${agentId}`
export const AGENT_API_STOP_URL = (agentId: string) => `${GO_API_URL}/sigma/stop/${agentId}`

export const AGENT_API_VALIDATE_TWITTER_CREDENTIALS_URL = `${GO_API_URL}/sigma/validate-credentials`

export const AGENT_ACTION_APPROVE_URL = (actionId: string) =>
  `${GO_API_URL}/sigma/approve/${actionId}`

export const AGENT_ACTION_REJECT_URL = (actionId: string) =>
  `${GO_API_URL}/sigma/reject/${actionId}`

export const AGENT_ACTION_FLAG_URL = (actionId: string) => `${GO_API_URL}/sigma/flag/${actionId}`

export const AGENT_ACTION_RESOLVE_FLAG_URL = (actionId: string) =>
  `${GO_API_URL}/sigma/flag/${actionId}/resolve`

export const AGENT_ACTION_CANCEL_URL = (actionId: string) =>
  `${GO_API_URL}/actions/${actionId}/cancel`

export const AGENT_ACTION_REGENERATE_URL = (actionId: string) =>
  `${GO_API_URL}/actions/${actionId}/regenerate`

export const CREATE_NEW_CHARACTER_URL = `${GO_API_URL}/delta/create`

export const AGENT_START_FEEDBACK_REFINEMENT_URL = `${GO_API_URL}/sigma/onboarding/process-feedback`

export const AGENT_GENERATE_IMAGE_SUMMARY_URL = `${GO_API_URL}/delta/generate-image-summary`

export const AGENT_GENERATE_DOCUMENT_SUMMARY_URL = `${GO_API_URL}/delta/generate-document-summary`

export const CREATE_POST_URL = `${GO_API_URL}/sigma/create-post`

export const GENERATE_IMAGE_URL = `${GO_API_URL}/images/generate`

export const GENERATE_REPLY_VARIATIONS_URL = `${GO_API_URL}/sigma/generate-reply-variations`

export const GENERATE_QUOTE_VARIATIONS_URL = `${GO_API_URL}/sigma/generate-quote-variations`

export const REPORTS_GENERATE_ALL_URL = `${GO_API_URL}/reports/generate-all`
export const REPORTS_AGENT_LATEST_URL = (agentId: string) => `${GO_API_URL}/reports/agent/${agentId}/latest`

export const REWRITE_TEXT_URL = `${GO_API_URL}/sigma/rewrite-text`
