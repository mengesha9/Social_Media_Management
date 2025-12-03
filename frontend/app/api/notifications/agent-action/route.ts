import { createClient } from "@/lib/supabase/server"
import { and, db, eq, notificationPreferencesTable } from "@squib/db"
import logger from "@squib/logger"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    // Check authentication
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { userId, agentId, type } = await request.json()

    // Verify the user is requesting for their own account
    if (user.id !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if preference already exists
    const existing = await db.query.notificationPreferencesTable.findFirst({
      where: and(
        eq(notificationPreferencesTable.userId, userId),
        eq(notificationPreferencesTable.agentId, agentId),
        eq(notificationPreferencesTable.type, type),
      ),
    })

    if (!existing) {
      // Create new notification preference
      await db.insert(notificationPreferencesTable).values({
        userId,
        agentId,
        type,
        enabled: true,
      })
    } else {
      // Update existing preference to enabled
      await db
        .update(notificationPreferencesTable)
        .set({ enabled: true, updatedAt: new Date() })
        .where(
          and(
            eq(notificationPreferencesTable.userId, userId),
            eq(notificationPreferencesTable.agentId, agentId),
            eq(notificationPreferencesTable.type, type),
          ),
        )
    }

    logger.info("User requested notification for agent first action", {
      userId,
      agentId,
      endpoint: "/api/notifications/agent-action",
      method: "POST",
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error("Error setting notification preference", {
      error,
      endpoint: "/api/notifications/agent-action",
      method: "POST",
    })
    return NextResponse.json({ error: "Failed to set notification preference" }, { status: 500 })
  }
}
