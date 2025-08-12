import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { db, eq, imageUploadsTable } from "@squib/db"
import logger from "@squib/logger"

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Check authentication
    const {
      data: { user },
    } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }
    
    const { imageId, canUse } = await req.json()
    
    if (!imageId || typeof canUse !== "boolean") {
      return NextResponse.json(
        { error: "Invalid request data" },
        { status: 400 }
      )
    }
    
    // Verify the image belongs to the user's agent
    const image = await db.query.imageUploadsTable.findFirst({
      where: eq(imageUploadsTable.id, imageId),
      with: {
        agent: true,
      },
    })
    
    if (!image) {
      return NextResponse.json(
        { error: "Image not found" },
        { status: 404 }
      )
    }
    
    if (image.agent?.userId !== user.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 403 }
      )
    }
    
    // Update the canUse status
    await db
      .update(imageUploadsTable)
      .set({ 
        canUse: canUse,
        updated_at: new Date()
      })
      .where(eq(imageUploadsTable.id, imageId))
    
    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error("Error toggling image canUse status", { error, endpoint: "/api/agent/image/toggle-can-use", method: "POST" })
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}