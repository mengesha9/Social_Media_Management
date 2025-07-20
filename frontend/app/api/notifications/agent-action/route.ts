import { NextResponse } from "next/server"
import { db, eq, userPreferences } from "@squib/db"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    
    // Check authentication
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { userId, agentId, type } = await request.json()

    // Verify the user is requesting for their own account
    if (user.id !== userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Get existing user preferences
    const existingPrefs = await db.query.userPreferences.findFirst({
      where: eq(userPreferences.userId, userId),
    })

    // For now, we'll just log this notification request
    // In a production system, you would store this in a notifications table
    // or update the user preferences schema to include notification settings
    console.log(`User ${userId} requested notification for agent ${agentId} first action`)

    // TODO: Implement actual notification storage
    // This would require adding notification fields to the userPreferences table
    // or creating a new notifications table

    // TODO: Send confirmation email about notification setup
    // This would be implemented when the agent takes its first action

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error setting notification preference:", error)
    return NextResponse.json(
      { error: "Failed to set notification preference" },
      { status: 500 }
    )
  }
}