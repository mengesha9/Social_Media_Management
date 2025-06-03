"use server"

import { db, processTable } from "@squib/db"
import { eq } from "drizzle-orm"

export const updateProcessBusinessInterest = async (
  processId: string,
  checked: boolean
) => {
  const [process] = await db
    .select()
    .from(processTable)
    .where(eq(processTable.id, processId))

  if (!process) {
    return { success: false, error: "Process not found", status: null }
  }

  await db
    .update(processTable)
    .set({
      displayBusinessInterest: checked,
    })
    .where(eq(processTable.id, processId))

  return {
    success: true,
    error: null,
    status: checked,
  }
}
