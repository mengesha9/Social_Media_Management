"use server"

import { agentUserLogsTable, eq, and, inArray, InferSelectModel, agentsTable } from "@squib/db"
import { db } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function deleteAllAgentLogs(
  agentId: string,
  filters?: {
    level?: ("error" | "warn" | "info" | "other")[]
  }
) {
  const { data: user, error } = await getUserInfo({ withAgents: true })
  if (error || !user) {
    throw new Error("User not found")
  }
  
  if (!user.agents.some((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)) {
    throw new Error("Unauthorized: You don't have access to this agent")
  }
  
  const conditions = [eq(agentUserLogsTable.agentId, agentId)]
  
  if (filters?.level && filters.level.length > 0) {
    conditions.push(inArray(agentUserLogsTable.level, filters.level))
  }
  
  await db.delete(agentUserLogsTable).where(and(...conditions))
}