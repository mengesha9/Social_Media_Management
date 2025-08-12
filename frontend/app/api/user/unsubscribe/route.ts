import { NextResponse } from "next/server"
import { db, eq, and, usersTable } from "@squib/db"
import logger from "@squib/logger"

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

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error("Error processing unsubscribe request", { error, endpoint: "/api/user/unsubscribe", method: "POST" })
    return NextResponse.json(
      { error: "Failed to process unsubscribe request" },
      { status: 500 }
    )
  }
}