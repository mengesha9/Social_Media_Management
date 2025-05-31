import { createClient } from "@/lib/supabase/server"
import { db, filesTable } from "@squib/db"
import { and, eq } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"

// Get authenticated user from Supabase
async function getAuthenticatedUser() {
  const supabase = createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  return { user, error }
}

export async function GET(request: NextRequest) {
  try {
    const { user, error: authError } = await getAuthenticatedUser()
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const searchParams = request.nextUrl.searchParams
    const fileId = searchParams.get("fileId")

    if (!fileId) {
      return NextResponse.json(
        { error: "File ID is required" },
        { status: 400 }
      )
    }

    // Get file from database
    const [file] = await db
      .select()
      .from(filesTable)
      .where(and(eq(filesTable.id, fileId), eq(filesTable.userId, user.id)))
      .limit(1)

    if (!file) {
      return NextResponse.json(
        { error: "File not found" },
        { status: 404 }
      )
    }

    // Generate signed URL
    const supabase = createClient()
    const { data, error: storageError } = await supabase.storage
      .from("files")
      .createSignedUrl(file.path, 3600) // 1 hour expiry

    if (storageError || !data) {
      console.error("Error generating signed URL:", storageError)
      return NextResponse.json(
        { error: "Failed to generate signed URL" },
        { status: 500 }
      )
    }

    return NextResponse.json(
      { 
        signedUrl: data.signedUrl,
        file: {
          id: file.id,
          name: file.name,
          mimeType: file.mimeType,
          size: file.size,
        }
      },
      { status: 200 }
    )
  } catch (error) {
    console.error("Error generating signed URL:", error)
    return NextResponse.json(
      { error: "Failed to generate signed URL" },
      { status: 500 }
    )
  }
} 