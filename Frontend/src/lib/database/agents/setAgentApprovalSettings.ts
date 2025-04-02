"use server"

import { db } from "@/db"
import { agentBehaviorLimitsTable } from "@/db/schema/agent/agent-schema"
import { and, eq } from "drizzle-orm"
import { getUserInfo } from "../user/getUserInfo"
import { getUsersRunningAgents } from "./getUserRunningAgents"
import { fetchWithAuthServer } from "@/lib/utils/supabase/fetchWithAuthServer"

type AgentApprovalSettings = {
  requiresPostApproval: boolean
  requiresReplyApproval: boolean
  requiresRepostApproval: boolean
  requiresLikeApproval: boolean
}

const GO_API_URL = process.env.NEXT_PUBLIC_GO_API_URL

export async function setAgentApprovalSettings(
  agentId: string,
  settings: AgentApprovalSettings
) {
  try {
    const [user, response] = await Promise.all([
      getUserInfo(),
      fetchWithAuthServer(
        `${GO_API_URL}/user/agents/status?agentIds=${agentId}`
      ),
    ])
    if (!response.ok) {
      return { data: null, error: "Failed to check agent status" }
    }
    const data = await response.json()

    if (!user) {
      return { data: null, error: "User not found" }
    }
    if (!user.agents.find((agent) => agent.id === agentId)) {
      return { data: null, error: "Agent not found" }
    }
    await db
      .update(agentBehaviorLimitsTable)
      .set({
        requiresPostApproval: settings.requiresPostApproval,
        requiresReplyApproval: settings.requiresReplyApproval,
        requiresRepostApproval: settings.requiresRepostApproval,
        requiresLikeApproval: settings.requiresLikeApproval,
      })
      .where(eq(agentBehaviorLimitsTable.agentId, agentId))

    if (data[agentId]) {
      // agent is running, we must update it inside eliza
    }

    return { data: null, error: null }
  } catch (error) {
    console.error("Failed to update agent approval settings", error)
    return { data: null, error: "Failed to update agent approval settings" }
  }
}
