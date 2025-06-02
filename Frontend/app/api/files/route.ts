import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { businessesTable, db, type BusinessFile } from "@squib/db"
import { and, eq } from "drizzle-orm"
import { NextRequest, NextResponse } from "next/server"
import { v4 as uuidv4 } from "uuid"
import { z } from "zod"

// Schema for file upload validation
const uploadSchema = z.object({
  businessId: z.string().uuid(),
  category: z.string().default("inspiration"),
})

// API response type for files (extends BusinessFile with additional metadata)
type FileResponse = BusinessFile & {
  id: string
  mimeType: string
  category: string
  createdAt: string
}

// Maximum file size (500MB as per form)
const MAX_FILE_SIZE = 500 * 1024 * 1024

// Allowed MIME types (as per form)
const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]

// Get authenticated user from Supabase
async function getAuthenticatedUser() {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  return { user, error }
}

// GET - Fetch files for a business
export async function GET(request: NextRequest) {
  try {
    const { user, error: authError } = await getAuthenticatedUser()
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = request.nextUrl
    const businessId = searchParams.get("businessId")
    const category = searchParams.get("category") || "inspiration"

    if (!businessId) {
      return NextResponse.json(
        { error: "Business ID is required" },
        { status: 400 }
      )
    }

    // Get business and its files
    const [business] = await db
      .select({
        inspirationFiles: businessesTable.inspirationFiles,
      })
      .from(businessesTable)
      .where(
        and(
          eq(businessesTable.id, businessId),
          eq(businessesTable.userId, user.id)
        )
      )
      .limit(1)

    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    // Convert stored BusinessFiles to API format with additional metadata
    const files: FileResponse[] = ((business.inspirationFiles || []) as BusinessFile[]).map(
      (file: BusinessFile, index: number) => ({
        ...file,
        id: `${businessId}-${index}`, // Generate consistent ID based on position
        mimeType: "application/octet-stream", // Default mime type
        category: category,
        createdAt: new Date().toISOString(),
      })
    )

    return NextResponse.json({ files }, { status: 200 })
  } catch (error) {
    console.error("Error fetching files:", error)
    return NextResponse.json(
      { error: "Failed to fetch files" },
      { status: 500 }
    )
  }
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
      return NextResponse.json({ error: "No files provided" }, { status: 400 })
    }

    // Validate each file
    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `File ${file.name} exceeds maximum size of 500MB` },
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

    // Verify business ownership
    const [business] = await db
      .select({
        inspirationFiles: businessesTable.inspirationFiles,
      })
      .from(businessesTable)
      .where(
        and(
          eq(businessesTable.id, businessId),
          eq(businessesTable.userId, user.id)
        )
      )
      .limit(1)

    if (!business) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    // Use admin client for storage operations
    const { supabase: adminSupabase, error: adminError } = await createAdminClient()
    if (adminError || !adminSupabase) {
      console.error("Admin client error:", adminError)
      return NextResponse.json({ error: "Storage service unavailable" }, { status: 503 })
    }

    const uploadedFiles: FileResponse[] = []
    const currentFiles = business.inspirationFiles || []

    // Upload files and create records
    for (const file of files) {
      try {
        // Generate unique file path with sanitized filename
        // Sanitize filename to remove special characters and spaces
        const sanitizedName = file.name
          .replace(/[^a-zA-Z0-9\.\-_]/g, '_')
          .replace(/_+/g, '_')
          .replace(/^_|_$/g, '')
        const fileName = `${businessId}/${category}/${uuidv4()}_${sanitizedName}`

        // Upload to Supabase storage
        const { data, error } = await adminSupabase.storage
          .from("onboarding-context")
          .upload(fileName, file, {
            contentType: file.type,
            upsert: false,
          })

        if (error) {
          console.error("Supabase upload error:", {
            error,
            fileName,
            fileSize: file.size,
            fileType: file.type,
            originalFileName: file.name
          })
          throw new Error(`Failed to upload ${file.name}: ${error.message || error}`)
        }

        // Create file record using BusinessFile structure
        const fileRecord: FileResponse = {
          id: uuidv4(),
          name: file.name,
          path: data.path,
          size: file.size,
          mimeType: file.type,
          category: category,
          createdAt: new Date().toISOString(),
        }

        uploadedFiles.push(fileRecord)
      } catch (error) {
        // Clean up any uploaded files on error
        for (const uploadedFile of uploadedFiles) {
          await adminSupabase.storage.from("onboarding-context").remove([uploadedFile.path])
        }
        throw error
      }
    }

    // Update business with new files (using exact BusinessFile structure)
    const businessFiles: BusinessFile[] = uploadedFiles.map(file => ({
      name: file.name,
      path: file.path,
      size: file.size
    }))
    const updatedFiles = [...currentFiles, ...businessFiles]
    await db
      .update(businessesTable)
      .set({
        inspirationFiles: updatedFiles,
        updatedAt: new Date(),
      })
      .where(eq(businessesTable.id, businessId))

    return NextResponse.json(
      { files: uploadedFiles, count: uploadedFiles.length },
      { status: 201 }
    )
  } catch (error) {
    console.error("Error uploading files:", error)
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to upload files",
      },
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

    // Find business that contains this file
    const businesses = await db
      .select()
      .from(businessesTable)
      .where(eq(businessesTable.userId, user.id))

    let targetBusiness = null
    let fileToDelete = null
    let fileIndex = -1

    for (const business of businesses) {
      const files = (business.inspirationFiles || []) as BusinessFile[]
      // Since we don't store IDs in BusinessFile, we need to match by file properties
      // For deletion, we'll use the index-based ID system
      const parts = fileId.split('-')
      if (parts.length >= 2) {
        const businessIdFromFile = parts.slice(0, -1).join('-')
        const indexFromFile = parseInt(parts[parts.length - 1])
        
        if (business.id === businessIdFromFile && indexFromFile < files.length) {
          targetBusiness = business
          fileToDelete = files[indexFromFile]
          fileIndex = indexFromFile
          break
        }
      }
    }

    if (!targetBusiness || !fileToDelete || fileIndex === -1) {
      return NextResponse.json({ error: "File not found" }, { status: 404 })
    }

    // Use admin client for storage operations
    const { supabase: adminSupabase, error: adminError } = await createAdminClient()
    if (adminError || !adminSupabase) {
      console.error("Admin client error:", adminError)
      return NextResponse.json({ error: "Storage service unavailable" }, { status: 503 })
    }

    // Delete from Supabase storage
    const { error: storageError } = await adminSupabase.storage
      .from("onboarding-context")
      .remove([fileToDelete.path])

    if (storageError) {
      console.error("Storage deletion error:", storageError)
    }

    // Update business to remove file
    const updatedFiles = (
      (targetBusiness.inspirationFiles || []) as BusinessFile[]
    ).filter((_, index) => index !== fileIndex)

    await db
      .update(businessesTable)
      .set({
        inspirationFiles: updatedFiles,
        updatedAt: new Date(),
      })
      .where(eq(businessesTable.id, targetBusiness.id))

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
