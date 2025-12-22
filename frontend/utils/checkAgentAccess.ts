"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentsTable, InferSelectModel } from "@squib/db"

type AgentWithAccess = InferSelectModel<typeof agentsTable> & {
  isClientAccess?: boolean
  accessType?: string
}

export async function checkAgentAccess(
  agentId: string,
  userId: string,
  requiredAccess: "read" | "write" = "write",
): Promise<{ hasAccess: boolean; error?: string }> {
  const { data: user, error: userError } = await getUserInfo({
    withAgents: true,
    withClientAgentAccess: true,
    withAgencyRole: true,
  })

  if (userError || !user) {
    return { hasAccess: false, error: "User not found" }
  }

  const agent = user.agents.find((a) => a.id === agentId) as AgentWithAccess | undefined

  if (!agent) {
    return { hasAccess: false, error: "Agent not found" }
  }

  // Check if user owns agent (has write access)
  if (agent.userId === userId) {
    return { hasAccess: true }
  }

  // Check if user has agency access (agency member with write access)
  if (agent.agencyBucketId && user.agencyId) {
    const role = user.agencyRole?.role
    if (role === "owner" || role === "admin" || role === "member") {
      return { hasAccess: true }
    }
  }

  // Check client access
  if (agent.isClientAccess) {
    if (requiredAccess === "read") {
      return { hasAccess: true }
    }
    // Write access not allowed for clients
    return {
      hasAccess: false,
      error: "Read-only access. You do not have permission to modify this agent.",
    }
  }

  return { hasAccess: false, error: "No access to this agent" }
}
