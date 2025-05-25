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
    // First fetch the process using the processId
    const process = await db.query.onboardingProcessTable.findFirst({
      where: eq(onboardingProcessTable.id, processId),
    })

    if (!process) {
      return { data: null, error: "Process sheet not found" }
    }

    // Then fetch user and business goals using the foreign keys from the process
    const [user, businessGoals] = await Promise.all([
      db.query.usersTable.findFirst({
        where: eq(usersTable.id, process.userId),
      }),
      process.businessGoalsId
        ? db.query.businessGoalsTable.findFirst({
            where: eq(businessGoalsTable.id, process.businessGoalsId),
          })
        : null,
    ])

    if (!user) {
      return { data: null, error: "User not found" }
    }

    return {
      data: {
        process,
        user,
        businessGoals: businessGoals || null,
      },
      error: null,
    }
  } catch (error) {
    console.error("Failed to fetch process information:", error)
    return { data: null, error: "Failed to fetch process information" }
  }
}
