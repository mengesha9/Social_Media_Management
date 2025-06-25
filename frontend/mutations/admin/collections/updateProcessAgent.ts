"use server"

import { db, processTable } from "@squib/db"
import { eq } from "drizzle-orm"

export const updateProcessAgent = async (
  processId: string,
  agentId: string
): Promise<{
  success: boolean
  error: string | null
}> => {
  try {
    await db
      .update(processTable)
      .set({
        agentId,
        updatedAt: new Date(),
      })
      .where(eq(processTable.id, processId))

    return { success: true, error: null }
  } catch (error) {
    console.error("Error updating process agent:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
} 