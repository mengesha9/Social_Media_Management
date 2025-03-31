"use server"

import { getServerEnvVar } from "@/new-src/server/utils/env"
import { Agent, AgentStatus } from "../../types/agent"
import { ValidationError } from "../utils/errors"

export async function validateUserId(userId: string | undefined): Promise<void> {
  if (!userId) {
    throw new ValidationError("User ID is required")
  }
}

export async function validateEnvironmentVariables() {
  return { 
    GO_API_URL: await getServerEnvVar('NEXT_PUBLIC_GO_API_URL')
  }
}

export async function formatAgentIds(agentIds: string[] | string): Promise<string> {
  return typeof agentIds === "string" ? agentIds : agentIds.join(",")
}

export async function createEmptyAgentResponse(): Promise<{
  success: true;
  agents: Agent[];
  agentStatus: AgentStatus;
}> {
  return {
    success: true,
    agents: [],
    agentStatus: {},
  }
}
