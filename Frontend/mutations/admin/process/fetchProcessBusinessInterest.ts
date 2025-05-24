"use server"

import { db } from "@squib/db"
import { onboardingProcessTable } from "@squib/db/src/schema"
import { eq } from "drizzle-orm"

export const fetchProcessBusinessInterest = async (processId: string) => {
  try {
    const [process] = await db
      .select()
      .from(onboardingProcessTable)
      .where(eq(onboardingProcessTable.id, processId))

    return process?.displayBusinessInterest || false
  } catch (error) {
    console.error(error)
    return false
  }
}
