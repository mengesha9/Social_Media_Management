const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

export const AGENT_API_STATUS_URL = `${GO_API_URL}/user/agents/status`
export const AGENT_API_START_URL = (agentId: string) =>
  `${GO_API_URL}/user/agent/${agentId}/start`
export const AGENT_API_STOP_URL = (agentId: string) =>
  `${GO_API_URL}/user/agent/${agentId}/stop`

export const PAYMENT_SUCCESS_STATUS_URL = (plan: "free" | "basic" | "growth") =>
  `/api/payment-success-status?plan=${plan}`

export const AGENT_ACTION_APPROVE_URL = (actionId: string) =>
  `${GO_API_URL}/tweets/pending/${actionId}/approve`
