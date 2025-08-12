import { NextRequest, NextResponse } from "next/server"
import { db } from "@squib/db"
import { slackConnectInvitationsTable } from "@squib/db"
import { eq } from "drizzle-orm"
import { createClient } from "@/lib/supabase/server"
import logger from "@squib/logger"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { userId, preference } = body

    if (!userId || !preference) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    if (userId !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check if there's an existing invitation record
    const existingInvitation = await db.query.slackConnectInvitationsTable.findFirst({
      where: eq(slackConnectInvitationsTable.userId, userId),
      orderBy: (invitations, { desc }) => [desc(invitations.createdAt)],
    })

    if (existingInvitation) {
      // Update existing invitation
      await db
        .update(slackConnectInvitationsTable)
        .set({ dismissalPreference: preference })
        .where(eq(slackConnectInvitationsTable.id, existingInvitation.id))
    } else {
      // Create new invitation record with dismissal preference
      await db.insert(slackConnectInvitationsTable).values({
        userId,
        dismissalPreference: preference,
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error("Error updating slack connect dismissal preference", { error, endpoint: "/api/slack-connect/dismiss", method: "POST" })
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
