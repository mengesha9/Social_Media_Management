"use server"

import { db, onboardingProcessTable, usersTable } from "@squib/db"
import { businessGoalsTable } from "@squib/db/src/schema"
import { eq, InferSelectModel } from "drizzle-orm"

export const fetchProcessInformation = async (
  processId: string
): Promise<{
  data: {
    process: InferSelectModel<typeof onboardingProcessTable> | null
    user: InferSelectModel<typeof usersTable> | null
    businessGoals: InferSelectModel<typeof businessGoalsTable> | null
  } | null
  error: string | null
}> => {
  try {
    const processSheet = await db.query.onboardingProcessTable.findFirst({
      where: eq(onboardingProcessTable.id, processId),
    })

    if (!processSheet) {
      return { data: null, error: "Process sheet not found" }
    }

    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, processSheet.userId),
    })

    if (!user) {
      return { data: null, error: "User not found" }
    }

    if (!processSheet.businessGoalsId) {
      return {
        data: { process: processSheet, user, businessGoals: null },
        error: null,
      }
    }

    const businessGoals = await db.query.businessGoalsTable.findFirst({
      where: eq(businessGoalsTable.id, processSheet.businessGoalsId ?? ""),
    })

    return {
      data: {
        process: processSheet,
        user,
        businessGoals: businessGoals ?? null,
      },
      error: null,
    }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Failed to fetch process sheet" }
  }
}
