import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, userMediaTable } from "@squib/db"
import { nanoid } from "nanoid"
import logger from "@squib/logger"

export async function POST(request: NextRequest) {
  try {
    // Get user info
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 401 }
      )
    }

    // Parse the request body
    const formData = await request.formData()
    const files = formData.getAll("files") as File[]

    if (files.length === 0) {
      return NextResponse.json(
        { error: "No files provided" },
        { status: 400 }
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

    // Validate file types - reject GIFs
    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "video/mp4"]
    const invalidFiles = files.filter(file => !allowedTypes.includes(file.type))
    
    if (invalidFiles.length > 0) {
      return NextResponse.json(
        { error: "Invalid file type. GIF files are no longer supported. Please use PNG, JPEG, WebP or MP4." },
        { status: 400 }
      )
    }

    const uploadedFiles = []

    for (const file of files) {
      // Generate unique filename
      const fileExt = file.name.split('.').pop()
      const uniqueFileName = `${user.id}/${nanoid()}.${fileExt}`

      // Convert file to buffer
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)

      // Upload to Supabase storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("user-media")
        .upload(uniqueFileName, buffer, {
          contentType: file.type,
          upsert: false
        })

      if (uploadError) {
        logger.error("Failed to upload file to Supabase storage", { 
          endpoint: "/api/user-media/upload", 
          method: "POST",
          userId: user.id,
          userEmail: user.email,
          fileName: file.name, 
          fileSize: file.size,
          fileType: file.type,
          error: uploadError.message,
          timestamp: new Date().toISOString()
        })
        continue
      }

      // Save file metadata to database
      const [insertedFile] = await db
        .insert(userMediaTable)
        .values({
          userId: user.id,
          name: file.name,
          path: uniqueFileName,
          size: file.size,
          mimeType: file.type,
          bucketId: "user-media"
        })
        .returning()

      // Get signed URL for the uploaded file
      const { data: signedUrlData } = await supabase.storage
        .from("user-media")
        .createSignedUrl(uniqueFileName, 126144000) // 4 years expiry

      uploadedFiles.push({
        ...insertedFile,
        signedUrl: signedUrlData?.signedUrl,
        path: insertedFile.path
      })
    }

    return NextResponse.json({ data: uploadedFiles })
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    const formData = await request.formData().catch(() => null)
    const files = formData ? formData.getAll("files") as File[] : []
    
    logger.error("Failed to upload user media files", { 
      endpoint: "/api/user-media/upload", 
      method: "POST",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      fileCount: files?.length || 0,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    })
    return NextResponse.json(
      { error: "Failed to upload media files" },
      { status: 500 }
    )
  }
}

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
}