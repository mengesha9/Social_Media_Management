"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentsTable, agentUserLogsTable, db, eq, InferSelectModel } from "@squib/db"

export async function deleteAgentLog(errorId: string) {
  const { data: user, error } = await getUserInfo({ withAgents: true })
  if (error || !user) {
    throw new Error("User not found")
  }

  const [logEntry] = await db
    .select()
    .from(agentUserLogsTable)
    .where(eq(agentUserLogsTable.id, errorId))
    .limit(1)

  if (!logEntry) {
    throw new Error("Log entry not found")
  }

  if (
    !user.agents.some(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === logEntry.agentId,
    )
  ) {
    throw new Error("Unauthorized: You don't have access to this agent")
  }

  await db.delete(agentUserLogsTable).where(eq(agentUserLogsTable.id, errorId))
}
