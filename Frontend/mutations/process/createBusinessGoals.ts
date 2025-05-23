"use server"

import { db, onboardingProcessTable } from "@squib/db"
import { businessGoalsTable } from "@squib/db/src/schema"
import { eq, InferInsertModel } from "drizzle-orm"

export const createBusinessGoals = async (
  processId: string,
  businessGoals: InferInsertModel<typeof businessGoalsTable>
): Promise<{ success: boolean; error: string | null }> => {
  try {
    const [process] = await db
      .select()
      .from(onboardingProcessTable)
      .where(eq(onboardingProcessTable.id, processId))
    if (!process) {
      console.error("Process not found")
      return { success: false, error: "Process not found" }
    }

    if (process.businessGoalsId) {
      await db
        .update(businessGoalsTable)
        .set(businessGoals)
        .where(eq(businessGoalsTable.id, process.businessGoalsId))
    } else {
      await db.transaction(async (tx) => {
        // First insert the business goals
        const [insertedGoal] = await tx
          .insert(businessGoalsTable)
          .values(businessGoals)
          .returning()

        // Then update the process with the new business goals ID
        await tx
          .update(onboardingProcessTable)
          .set({
            businessGoalsId: insertedGoal.id,
          })
          .where(eq(onboardingProcessTable.id, processId))
      })
    }

    return { success: true, error: null }
  } catch (error) {
    console.error(error)
    return { success: false, error: "Failed to create business goals" }
  }
}
