import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { eq } from "drizzle-orm"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { userId } = await request.json()

    if (!userId) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 }
      )
    }

    // Update the user's email verification status in the database
    await db.update(usersTable)
      .set({ 
        emailVerified: true,
      })
      .where(eq(usersTable.id, userId))

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error verifying email:", error)
    return NextResponse.json(
      { error: "Failed to verify email" },
      { status: 500 }
    )
  }
}
