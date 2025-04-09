"use server"
import { db } from "@/db"
import { actionsTable } from "@/db/schema/actions/action-schema"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { eq } from "drizzle-orm"

export const rejectAgentAction = async (actionId: string, reason?: string) => {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return { data: null, error: "Failed to get user info" }
    }
    await db
      .update(actionsTable)
      .set({
        rejectionReason: reason,
        status: "rejected",
      })
      .where(eq(actionsTable.id, actionId))
    return { data: true, error: null }
  } catch (error) {
    return { data: null, error: "Failed to reject action" }
  }
}
