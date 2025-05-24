"use server"

import { agentsTable, db, onboardingProcessTable } from "@squib/db"
import { eq } from "drizzle-orm"

export const assignProcessAgent = async (
  processId: string,
  agentId: string
) => {
  try {
    const process = await db.query.onboardingProcessTable.findFirst({
      where: eq(onboardingProcessTable.id, processId),
    })

    if (!process) {
      return { data: null, error: "Process not found" }
    }

    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent) {
      return { data: null, error: "Agent not found" }
    }

    const updatedProcess = await db
      .update(onboardingProcessTable)
      .set({
        agentId: agent.id,
      })
      .where(eq(onboardingProcessTable.id, processId))

    return { data: updatedProcess, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Failed to assign agent" }
  }
}
