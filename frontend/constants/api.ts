const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

if (!GO_API_URL) {
  throw new Error("NEXT_PUBLIC_GO_API_URL is not set")
}

export const AGENT_API_OVERALL_FEEDBACK_URL = `${GO_API_URL}/delta/overall-feedback`
export const GO_RESTART_AGENT_URL = (agentId: string) => `${GO_API_URL}/sigma/restart/${agentId}`

export const AGENT_API_STATUS_URL = `${GO_API_URL}/sigma/status`

export const AGENT_ADMIN_STATUS_URL = `${GO_API_URL}/admin/agent-status`

export const AGENT_ADMIN_START_URL = (agentId: string) =>
  `${GO_API_URL}/admin/start-agent/${agentId}`
export const AGENT_ADMIN_STOP_URL = (agentId: string) => `${GO_API_URL}/admin/stop-agent/${agentId}`

export const AGENT_API_START_URL = (agentId: string) => `${GO_API_URL}/sigma/start/${agentId}`
export const AGENT_API_STOP_URL = (agentId: string) => `${GO_API_URL}/sigma/stop/${agentId}`

export const AGENT_API_VALIDATE_TWITTER_CREDENTIALS_URL = `${GO_API_URL}/sigma/validate-credentials`

export const AGENT_API_GENERATE_POSTS_URL = `${GO_API_URL}/sigma/onboarding/generate-posts`
export const AGENT_API_GENERATE_REPLIES_URL = `${GO_API_URL}/sigma/onboarding/generate-replies`

export const AGENT_API_VERIFY_URL = `${GO_API_URL}/users/verify`

export const AGENT_API_DELETE_URL = (agentId: string) => `${GO_API_URL}/sigma/delete/${agentId}`

export const PAYMENT_SUCCESS_STATUS_URL = (plan: "free" | "basic" | "growth") =>
  `/api/payment-success-status?plan=${plan}`

export const AGENT_ACTION_APPROVE_URL = (actionId: string) =>
  `${GO_API_URL}/sigma/approve/${actionId}`

export const AGENT_ACTION_REJECT_URL = (actionId: string) =>
  `${GO_API_URL}/sigma/reject/${actionId}`

export const AGENT_ACTION_CANCEL_URL = (actionId: string) =>
  `${GO_API_URL}/actions/${actionId}/cancel`

export const AGENT_SCRAPE_STATUS_URL = (jobId: string) =>
  `${GO_API_URL}/twitter-scraper/jobs/${jobId}`

export const AGENT_SUBMIT_ANALYTICS_JOB_URL = (agentId: string, username: string) =>
  `${GO_API_URL}/analytics/submit-raw-job?agentId=${agentId}&username=${username}`

export const CREATE_NEW_CHARACTER_URL = `${GO_API_URL}/delta/create`

export const AGENT_NEW_SCRAPE_URL = `${GO_API_URL}/enigma/create`

export const AGENT_START_FEEDBACK_REFINEMENT_URL = `${GO_API_URL}/sigma/onboarding/process-feedback`

export const AGENT_GENERATE_IMAGE_SUMMARY_URL = `${GO_API_URL}/delta/generate-image-summary`
export const AGENT_GENERATE_MBTI_URL = `${GO_API_URL}/delta/generate-mbti`

export const CREATE_POST_URL = `${GO_API_URL}/sigma/create-post`
