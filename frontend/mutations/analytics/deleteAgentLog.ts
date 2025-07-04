"use server"

import { agentErrorsTable, eq } from "@squib/db"
import { db } from "@squib/db"

export async function deleteAgentLog(errorId: string) {
  await db.delete(agentErrorsTable).where(eq(agentErrorsTable.id, errorId))
}
