import { NextRequest, NextResponse } from "next/server"
import logger from "@squib/logger"
import { createAdminClient } from "@/lib/supabase/admin"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, userMediaTable, eq, desc } from "@squib/db"
import * as Sentry from "@sentry/nextjs"

export async function GET(request: NextRequest) {
  try {
    // Get user info
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      return NextResponse.json({ error: "User not found" }, { status: 401 })
    }

    // Get user's media from database
    const mediaRecords = await db
      .select()
      .from(userMediaTable)
      .where(eq(userMediaTable.userId, user.id))
      .orderBy(desc(userMediaTable.createdAt))

    // Create Supabase admin client
    const { supabase, error: adminError } = await createAdminClient()
    if (adminError || !supabase) {
      return NextResponse.json(
        { error: adminError || "Failed to create admin client" },
        { status: 500 },
      )
    }

    // Generate signed URLs for all media files
    const mediaWithUrls = await Promise.all(
      mediaRecords.map(async (media) => {
        const { data: signedUrlData } = await supabase.storage
          .from(media.bucketId)
          .createSignedUrl(media.path, 126144000) // 4 years expiry

        return {
          ...media,
          signedUrl: signedUrlData?.signedUrl,
        }
      }),
    )

    return NextResponse.json({ data: mediaWithUrls })
  } catch (error) {
    logger.error("Error fetching user media:", error)
    Sentry.captureException(error)
    return NextResponse.json({ error: "Failed to fetch media files" }, { status: 500 })
  }
}
