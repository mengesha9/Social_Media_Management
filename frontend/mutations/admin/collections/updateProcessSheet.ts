"use server"

import { db, processTable } from "@squib/db"
import { eq } from "drizzle-orm"

export const updateProcessSheet = async (
  processId: string,
  step?: number,
  displayGeneration: boolean = false
): Promise<{
  success: boolean
  error: string | null
}> => {
  try {
    const updateData: {
      step?: number
      updatedAt: Date
      displayGeneration: boolean
    } = {
      updatedAt: new Date(),
      displayGeneration
    }

    if (step !== undefined) {
      updateData.step = step
    }

    await db
      .update(processTable)
      .set(updateData)
      .where(eq(processTable.id, processId))

    return { success: true, error: null }
  } catch (error) {
    console.error("Error updating process sheet:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}
