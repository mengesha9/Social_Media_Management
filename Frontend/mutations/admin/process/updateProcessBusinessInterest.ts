"use server"

import { db } from "@squib/db"
import { onboardingProcessTable } from "@squib/db/src/schema"
import { eq } from "drizzle-orm"

export const updateProcessBusinessInterest = async (
  processId: string,
  checked: boolean
) => {
  const [process] = await db
    .select()
    .from(onboardingProcessTable)
    .where(eq(onboardingProcessTable.id, processId))

  if (!process) {
    return { success: false, error: "Process not found", status: null }
  }

  await db
    .update(onboardingProcessTable)
    .set({
      displayBusinessInterest: checked,
    })
    .where(eq(onboardingProcessTable.id, processId))

  return {
    success: true,
    error: null,
    status: checked,
  }
}
