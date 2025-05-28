"use server"

import { db, processTable, businessesTable } from "@squib/db"
import { eq, InferInsertModel } from "drizzle-orm"

export const updateBusinessGoals = async (
  processId: string,
  businessGoals: InferInsertModel<typeof businessesTable>
): Promise<{ success: boolean; error: string | null }> => {
  try {
    // Get process and business goals in a single query
    const [process] = await db
      .select({
        id: processTable.id,
        businessId: processTable.businessId,
      })
      .from(processTable)
      .where(eq(processTable.id, processId))

    if (!process) {
      return { success: false, error: "Process not found" }
    }

    // If business goals exist, update directly
    if (process.businessId) {
      await db
        .update(businessesTable)
        .set(businessGoals)
        .where(eq(businessesTable.id, process.businessId))

      return { success: true, error: null }
    }

    // Otherwise create new business goals and link to process
    const [insertedGoal] = await db
      .insert(businessesTable)
      .values(businessGoals)
      .returning()

    await db
      .update(processTable)
      .set({ businessId: insertedGoal.id })
      .where(eq(processTable.id, processId))

    return { success: true, error: null }
  } catch (error) {
    console.error("Failed to update business goals:", error)
    return { success: false, error: "Failed to update business goals" }
  }
}
