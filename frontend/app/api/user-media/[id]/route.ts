import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, userMediaTable, eq } from "@squib/db"

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    
    // Get user info
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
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
      return NextResponse.json(
        { error: "Media not found" },
        { status: 404 }
      )
    }

    // Verify user owns this media
    if (mediaRecord.userId !== user.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 403 }
      )
    }

    // Create Supabase admin client
    const { supabase, error: adminError } = await createAdminClient()
    if (adminError || !supabase) {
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
      console.error("Error deleting file from storage:", deleteError)
      // Continue even if storage deletion fails
    }

    // Delete from database
    await db
      .delete(userMediaTable)
      .where(eq(userMediaTable.id, id))

    return NextResponse.json({ data: { success: true } })
  } catch (error) {
    console.error("Error deleting user media:", error)
    return NextResponse.json(
      { error: "Failed to delete media" },
      { status: 500 }
    )
  }
}