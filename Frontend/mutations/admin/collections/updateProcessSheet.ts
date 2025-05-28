"use server"

import { db, onboardingProcessTable } from "@squib/db"
import { eq } from "drizzle-orm"

export const updateProcessSheet = async (
  processId: string,
  step: number
): Promise<{
  success: boolean
  error: string | null
}> => {
  try {
    await db
      .update(onboardingProcessTable)
      .set({ step, updatedAt: new Date() })
      .where(eq(onboardingProcessTable.id, processId))

    return { success: true, error: null }
  } catch (error) {
    console.error("Error updating process sheet:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
} 