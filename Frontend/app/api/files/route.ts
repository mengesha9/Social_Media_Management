import { createClient } from "@/lib/supabase/server"
import { db, filesTable } from "@squib/db"
import { and, eq } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"
import { v4 as uuidv4 } from "uuid"
import { z } from "zod"

// Schema for file upload validation
const uploadSchema = z.object({
  businessId: z.string().uuid().optional(),
  category: z.string().default("inspiration"),
})

// Maximum file size (10MB)
const MAX_FILE_SIZE = 10 * 1024 * 1024

// Allowed MIME types
const ALLOWED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "video/x-msvideo",
  "video/webm",
  "application/pdf",
  "text/csv",
]

// Get authenticated user from Supabase
async function getAuthenticatedUser() {
  const supabase = createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  return { user, error }
}

// POST - Upload new files
export async function POST(request: NextRequest) {
  try {
    const { user, error: authError } = await getAuthenticatedUser()
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const formData = await request.formData()
    const files = formData.getAll("files") as File[]
    const metadata = formData.get("metadata")

    // Validate metadata
    const metadataResult = uploadSchema.safeParse(
      metadata ? JSON.parse(metadata as string) : {}
    )

    if (!metadataResult.success) {
      return NextResponse.json(
        { error: "Invalid metadata", details: metadataResult.error.flatten() },
        { status: 400 }
      )
    }

    const { businessId, category } = metadataResult.data

    // Validate files
    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: "No files provided" },
        { status: 400 }
      )
    }

    // Validate each file
    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `File ${file.name} exceeds maximum size of 10MB` },
          { status: 400 }
        )
      }

      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        return NextResponse.json(
          { error: `File type ${file.type} is not allowed` },
          { status: 400 }
        )
      }
    }

    const supabase = createClient()
    const uploadedFiles = []

    // Upload files and create database records
    for (const file of files) {
      try {
        // Generate unique file path
        const fileExt = file.name.split(".").pop()
        const fileName = `${user.id}/${category}/${uuidv4()}.${fileExt}`

        // Upload to Supabase storage
        const { data, error } = await supabase.storage
          .from("files")
          .upload(fileName, file, {
            contentType: file.type,
            upsert: false,
          })

        if (error) {
          console.error("Supabase upload error:", error)
          throw new Error(`Failed to upload ${file.name}`)
        }

        // Create database record
        const [dbFile] = await db
          .insert(filesTable)
          .values({
            userId: user.id,
            businessId,
            name: file.name,
            path: data.path,
            size: file.size,
            mimeType: file.type,
            category,
          })
          .returning()

        uploadedFiles.push(dbFile)
      } catch (error) {
        // Clean up any uploaded files on error
        for (const uploadedFile of uploadedFiles) {
          await supabase.storage.from("files").remove([uploadedFile.path])
          await db.delete(filesTable).where(eq(filesTable.id, uploadedFile.id))
        }
        throw error
      }
    }

    return NextResponse.json(
      { files: uploadedFiles, count: uploadedFiles.length },
      { status: 201 }
    )
  } catch (error) {
    console.error("Error uploading files:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to upload files" },
      { status: 500 }
    )
  }
}

// DELETE - Delete a file
export async function DELETE(request: NextRequest) {
  try {
    const { user, error: authError } = await getAuthenticatedUser()
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = request.nextUrl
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

    // Delete from Supabase storage
    const supabase = createClient()
    const { error: storageError } = await supabase.storage
      .from("files")
      .remove([file.path])

    if (storageError) {
      console.error("Storage deletion error:", storageError)
    }

    // Delete from database
    await db.delete(filesTable).where(eq(filesTable.id, fileId))

    return NextResponse.json(
      { message: "File deleted successfully" },
      { status: 200 }
    )
  } catch (error) {
    console.error("Error deleting file:", error)
    return NextResponse.json(
      { error: "Failed to delete file" },
      { status: 500 }
    )
  }
}