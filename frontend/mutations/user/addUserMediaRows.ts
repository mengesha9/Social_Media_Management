"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createAdminClient } from "@/lib/supabase/admin"
import { db, userMediaTable } from "@squib/db"

export async function addUserMediaRows(
  files: {
    path: string
    name: string
    size: number
    mimeType: string
  }[],
) {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return {
        data: null,
        error: "User not found",
      }
    }

    const { supabase, error: adminError } = await createAdminClient()
    if (adminError || !supabase) {
      return {
        data: null,
        error: adminError || "Failed to create admin client",
      }
    }

    const uploadedFiles = []

    for (const file of files) {
      // Save file metadata to database
      const [insertedFile] = await db
        .insert(userMediaTable)
        .values({
          userId: user.id,
          name: file.name,
          path: file.path,
          size: file.size,
          mimeType: file.mimeType,
          bucketId: "user-media",
        })
        .returning()

      // Get signed URL for the uploaded file
      const { data: signedUrlData } = await supabase.storage
        .from("user-media")
        .createSignedUrl(file.path, 126144000) // 4 years expiry

      uploadedFiles.push({
        ...insertedFile,
        signedUrl: signedUrlData?.signedUrl,
      })
    }

    return {
      data: uploadedFiles,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: "Error adding media rows",
    }
  }
}
