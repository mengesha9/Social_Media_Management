"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/utils/supabase/server"
import { db } from "@/db"
import { actionsTable, agentsTable } from "@/db/schema"
import { eq } from "drizzle-orm"

export async function rejectAgentAction(actionId: string, reason: string) {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getUser()
    if (!data.user) {
      return { success: false, error: "User not found" }
    }
    if (error) {
      return { success: false, error: "Failed to get user" }
    }
    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, actionId),
    })
    if (!action) {
      return { success: false, error: "Action not found" }
    }
    const agents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, data.user.id),
    })
    if (!agents.length) {
      return { success: false, error: "Agent not found" }
    }
    if (!agents.some((agent) => agent.userId === data.user.id)) {
      return { success: false, error: "Not authorized" }
    }

    await db
      .update(actionsTable)
      .set({
        status: "rejected",
        rejectionReason: reason.trim().slice(0, 4096),
      })
      .where(eq(actionsTable.id, actionId))

    return { success: true, error: null }
  } catch (error) {
    console.error("Failed to reject action", error)
    return { success: false, error: "Failed to reject action" }
  }
}
