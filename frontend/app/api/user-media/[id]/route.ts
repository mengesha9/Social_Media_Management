import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, userMediaTable, eq } from "@squib/db"
import * as Sentry from "@sentry/nextjs"
import logger from "@squib/logger"

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let mediaId = ""
  try {
    const { id } = await params
    mediaId = id
    
    // Get user info
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      Sentry.captureMessage("User not found during media deletion", {
        level: "warning",
        extra: {
          mediaId: id
        }
      })
      return NextResponse.json(
        { error: "User not found" },
        { status: 401 }
      )
    }

    // Get the media record from database
    const [mediaRecord] = await db
      .select()
      .from(userMediaTable)
      .where(eq(userMediaTable.id, id))
      .limit(1)

    if (!mediaRecord) {
      Sentry.captureMessage("Media not found during deletion", {
        level: "warning",
        extra: {
          mediaId: id
        }
      })
      return NextResponse.json(
        { error: "Media not found" },
        { status: 404 }
      )
    }

    // Verify user owns this media
    if (mediaRecord.userId !== user.id) {
      Sentry.captureMessage("Unauthorized media deletion attempt", {
        level: "warning",
        extra: {
          mediaId: id,
          userId: user.id,
          mediaUserId: mediaRecord.userId
        }
      })
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 403 }
      )
    }

    // Create Supabase admin client
    const { supabase, error: adminError } = await createAdminClient()
    if (adminError || !supabase) {
      Sentry.captureMessage("Failed to create admin client during media deletion", {
        level: "warning",
        extra: {
          mediaId: id,
          adminError: adminError
        }
      })
      return NextResponse.json(
        { error: adminError || "Failed to create admin client" },
        { status: 500 }
      )
    }

    // Delete from Supabase storage
    const { error: deleteError } = await supabase.storage
      .from(mediaRecord.bucketId)
      .remove([mediaRecord.path])

    if (deleteError) {
      Sentry.captureMessage("Error deleting file from storage during media deletion", {
        level: "warning",
        extra: {
          mediaId: id,
          deleteError: deleteError
        }
      })
      // Continue even if storage deletion fails
    }

    // Delete from database
    await db
      .delete(userMediaTable)
      .where(eq(userMediaTable.id, id))

    return NextResponse.json({ data: { success: true } })
  } catch (error) {
    logger.error("Error deleting user media", { error, mediaId, endpoint: "/api/user-media/[id]", method: "DELETE" })
    Sentry.captureException(error)
    return NextResponse.json(
      { error: "Failed to delete media" },
      { status: 500 }
    )
  }
}