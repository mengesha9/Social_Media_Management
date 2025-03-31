import { Agent, AgentStatus } from "../../types/agent"
import { ValidationError } from "../utils/errors"

export const validateUserId = (userId: string | undefined): asserts userId is string => {
  if (!userId) {
    throw new ValidationError("User ID is required")
  }
}

export const validateEnvironmentVariables = () => {
  const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL
  
  if (!GO_API_URL) {
    throw new Error("GO_API_URL is not defined")
  }
  
  return { GO_API_URL }
}

export const formatAgentIds = (agentIds: string[] | string): string => {
  return typeof agentIds === "string" ? agentIds : agentIds.join(",")
}

export const createEmptyAgentResponse = (): {
  success: true;
  agents: Agent[];
  agentStatus: AgentStatus;
} => {
  return {
    success: true,
    agents: [],
    agentStatus: {},
  }
} 