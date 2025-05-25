"use server"

import { db, onboardingProcessTable } from "@squib/db"
import { businessGoalsTable } from "@squib/db/src/schema"
import { eq, InferInsertModel } from "drizzle-orm"

export const updateBusinessGoals = async (
  processId: string,
  businessGoals: InferInsertModel<typeof businessGoalsTable>
): Promise<{ success: boolean; error: string | null }> => {
  try {
    // Get process and business goals in a single query
    const [process] = await db
      .select({
        id: onboardingProcessTable.id,
        businessGoalsId: onboardingProcessTable.businessGoalsId,
      })
      .from(onboardingProcessTable)
      .where(eq(onboardingProcessTable.id, processId))

    if (!process) {
      return { success: false, error: "Process not found" }
    }

    // If business goals exist, update directly
    if (process.businessGoalsId) {
      await db
        .update(businessGoalsTable)
        .set(businessGoals)
        .where(eq(businessGoalsTable.id, process.businessGoalsId))

      return { success: true, error: null }
    }

    // Otherwise create new business goals and link to process
    const [insertedGoal] = await db
      .insert(businessGoalsTable)
      .values(businessGoals)
      .returning()

    await db
      .update(onboardingProcessTable)
      .set({ businessGoalsId: insertedGoal.id })
      .where(eq(onboardingProcessTable.id, processId))

    return { success: true, error: null }
  } catch (error) {
    console.error("Failed to update business goals:", error)
    return { success: false, error: "Failed to update business goals" }
  }
}
