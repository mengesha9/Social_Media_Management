import { NextResponse } from "next/server"
import { db, eq, usersTable, sql } from "@squib/db"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    
    // Check authentication
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const preferences = await request.json()

    // Update user email preferences
    await db.update(usersTable)
      .set({ 
        emailPreferences: preferences,
        // Generate unsubscribe token if not exists
        unsubscribeToken: sql`COALESCE(unsubscribe_token, gen_random_uuid())`
      })
      .where(eq(usersTable.id, user.id))

    console.log(`Updated email preferences for user ${user.id}:`, preferences)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error updating email preferences:", error)
    return NextResponse.json(
      { error: "Failed to update email preferences" },
      { status: 500 }
    )
  }
}