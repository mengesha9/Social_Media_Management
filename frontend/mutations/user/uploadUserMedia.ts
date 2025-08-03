"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, userMediaTable } from "@squib/db"
import { createAdminClient } from "@/lib/supabase/admin"
import { nanoid } from "nanoid"

interface UploadUserMediaParams {
  files: Array<{
    name: string
    content: string // base64 encoded file content
    size: number
    mimeType: string
  }>
}

export async function uploadUserMedia({ files }: UploadUserMediaParams) {
  console.log("uploadUserMedia called with files:", files.length)
  try {
    // Get user info
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      console.error("User error:", userError)
      return { data: null, error: "User not found" }
    }
    console.log("User found:", user.id)

    // Create Supabase admin client
    const { supabase, error: adminError } = await createAdminClient()
    if (adminError || !supabase) {
      console.error("Admin client error:", adminError)
      return { data: null, error: adminError || "Failed to create admin client" }
    }
    console.log("Admin client created")

    const uploadedFiles = []

    for (const file of files) {
      // Generate unique filename
      const fileExt = file.name.split('.').pop()
      const uniqueFileName = `${user.id}/${nanoid()}.${fileExt}`

      // Convert base64 to buffer
      const base64Data = file.content.split(',')[1] || file.content
      const buffer = Buffer.from(base64Data, 'base64')

      // Upload to Supabase storage
      console.log("Uploading file:", uniqueFileName, "size:", buffer.length)
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("user-media")
        .upload(uniqueFileName, buffer, {
          contentType: file.mimeType,
          upsert: false
        })

      if (uploadError) {
        console.error("Error uploading file:", uploadError)
        continue
      }
      console.log("File uploaded successfully:", uploadData)

      // Save file metadata to database
      const [insertedFile] = await db
        .insert(userMediaTable)
        .values({
          userId: user.id,
          name: file.name,
          path: uniqueFileName,
          size: file.size,
          mimeType: file.mimeType,
          bucketId: "user-media"
        })
        .returning()

      // Get signed URL for the uploaded file
      const { data: signedUrlData } = await supabase.storage
        .from("user-media")
        .createSignedUrl(uniqueFileName, 3600) // 1 hour expiry

      uploadedFiles.push({
        ...insertedFile,
        signedUrl: signedUrlData?.signedUrl
      })
    }

    console.log("All files processed, returning:", uploadedFiles.length, "files")
    return { data: uploadedFiles, error: null }
  } catch (error) {
    console.error("Error uploading user media:", error)
    return { data: null, error: "Failed to upload media files" }
  }
}