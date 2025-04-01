import { postAgentStatus as postAgentStatusMutation } from "./mutations/agents"

export const postAgentStatus = async (
  userId: string,
  agentId: string,
  action: "start" | "stop",
  signal?: AbortSignal
): Promise<{
  success: boolean
  error?: string
}> => {
  return await postAgentStatusMutation(userId, agentId, action, signal)
}
