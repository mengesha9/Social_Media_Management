import { NextResponse } from "next/server"
import { db, eq, and, usersTable } from "@squib/db"

export async function POST(request: Request) {
  try {
    const { userId, email, preferences } = await request.json()

    if (!userId || !email) {
      return NextResponse.json({ error: "Missing userId or email" }, { status: 400 })
    }

    // Find user by userId and email (both must match for security)
    const user = await db.query.usersTable.findFirst({
      where: and(
        eq(usersTable.id, userId),
        eq(usersTable.email, email)
      )
    })

    if (!user) {
      return NextResponse.json({ error: "Invalid unsubscribe link" }, { status: 404 })
    }

    // Update user email preferences
    await db.update(usersTable)
      .set({ 
        emailPreferences: preferences
      })
      .where(eq(usersTable.id, user.id))

    console.log(`Updated email preferences via unsubscribe for user ${user.id}:`, preferences)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error processing unsubscribe:", error)
    return NextResponse.json(
      { error: "Failed to process unsubscribe request" },
      { status: 500 }
    )
  }
}