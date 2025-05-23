"use server"

import { db, onboardingProcessTable, usersTable } from "@squib/db"
import { eq, InferSelectModel } from "drizzle-orm"

export const fetchProcessSheet = async (
  processId: string
): Promise<{
  data: {
    process: InferSelectModel<typeof onboardingProcessTable> | null
    user: InferSelectModel<typeof usersTable> | null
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

    return { data: { process: processSheet, user }, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Failed to fetch process sheet" }
  }
}
