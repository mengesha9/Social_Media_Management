"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  deleteFileFromSupabase,
  uploadMultipleFiles,
} from "@/lib/supabase/storage"

export async function uploadInspirationFiles(formData: FormData): Promise<{
  success: boolean
  urls: string[]
  errors: string[]
  message?: string
}> {
  try {
    // Check if user is authenticated
    const { data: user, error: authError } = await getUserInfo()
    if (authError || !user) {
      return {
        success: false,
        urls: [],
        errors: ["Authentication required to upload files"],
      }
    }

    const files = formData.getAll("files") as File[]

    if (!files || files.length === 0) {
      return {
        success: false,
        urls: [],
        errors: ["No files provided"],
      }
    }

    // Validate file types and sizes
    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/jpg",
      "application/pdf",
      "text/csv",
      "video/mp4",
      "video/quicktime",
      "video/x-msvideo",
      "video/webm",
    ]

    const maxFileSize = 2 * 1024 * 1024 // 2MB

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        return {
          success: false,
          urls: [],
          errors: [
            `File type ${file.type} is not allowed. Allowed types: PNG, JPG, PDF, CSV`,
          ],
        }
      }

      if (file.size > maxFileSize) {
        return {
          success: false,
          urls: [],
          errors: [`File ${file.name} exceeds maximum size of 2MB`],
        }
      }
    }

    // Upload files to Supabase storage using admin client
    const result = await uploadMultipleFiles(
      files,
      "curation-inspiration",
      "inspiration"
    )

    if (!result.success) {
      return {
        success: false,
        urls: [],
        errors: result.errors,
      }
    }

    return {
      success: true,
      urls: result.urls,
      errors: [],
      message: `Successfully uploaded ${result.urls.length} file(s)`,
    }
  } catch (error) {
    console.error("Upload server action error:", error)
    return {
      success: false,
      urls: [],
      errors: [
        error instanceof Error ? error.message : "Unknown error occurred",
      ],
    }
  }
}

export async function deleteInspirationFile(fileUrl: string): Promise<{
  success: boolean
  error?: string
}> {
  try {
    // Extract filename from URL
    const url = new URL(fileUrl)
    const pathParts = url.pathname.split("/")
    // const fileName = pathParts[pathParts.length - 1]
    const folderPath = pathParts.slice(-2).join("/") // Gets "inspiration/filename"

    const result = await deleteFileFromSupabase(
      folderPath,
      "curation-inspiration"
    )

    return result
  } catch (error) {
    console.error("Delete server action error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}
