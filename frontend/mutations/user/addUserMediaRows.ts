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

    const { supabase: adminSupabase, error: adminError } = await createAdminClient()
    if (adminError || !adminSupabase) {
      return {
        data: null,
        error: adminError || "Failed to create admin client",
      }
    }

    const insertedRows = await db
      .insert(userMediaTable)
      .values(
        files.map((file) => ({
          userId: user.id,
          name: file.name,
          path: file.path,
          size: file.size,
          mimeType: file.mimeType,
          bucketId: "user-media",
        })),
      )
      .returning()

    const uploadedFiles = await Promise.all(
      insertedRows.map(async (insertedFile) => {
        const { data: signedUrlData } = await adminSupabase.storage
          .from("user-media")
          .createSignedUrl(insertedFile.path, 126144000)

        return {
          ...insertedFile,
          signedUrl: signedUrlData?.signedUrl,
        }
      }),
    )

    return {
      data: uploadedFiles,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Error adding media rows",
    }
  }
}
