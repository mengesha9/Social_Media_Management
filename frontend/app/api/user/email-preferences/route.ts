import { createClient } from "@/lib/supabase/server"
import { db, eq, sql, usersTable } from "@squib/db"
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

    const preferences = await request.json()

    // Update user email preferences
    await db
      .update(usersTable)
      .set({
        emailPreferences: preferences,
        // Generate unsubscribe token if not exists
        unsubscribeToken: sql`COALESCE(unsubscribe_token, gen_random_uuid())`,
      })
      .where(eq(usersTable.id, user.id))

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error("Error updating email preferences", {
      error,
      endpoint: "/api/user/email-preferences",
      method: "POST",
    })
    return NextResponse.json({ error: "Failed to update email preferences" }, { status: 500 })
  }
}
