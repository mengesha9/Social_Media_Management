"use server"

import { createAdminClient } from "./admin"

export async function deleteFileFromSupabase(
  fileName: string,
  bucket: string = "curation-inspiration"
): Promise<{ success: boolean; error?: string }> {
  try {
    const { supabase, error: adminError } = await createAdminClient()

    if (adminError || !supabase) {
      return {
        success: false,
        error: adminError || "Failed to create admin client",
      }
    }

    const { error } = await supabase.storage.from(bucket).remove([fileName])

    if (error) {
      return { success: false, error: error.message }
    }

    return { success: true }
  } catch (error) {
    console.error("File deletion error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}

export async function uploadFileToSupabase(
  file: File,
  bucket: string = "curation-inspiration",
  folder: string = "inspiration"
): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const { supabase, error: adminError } = await createAdminClient()

    if (adminError || !supabase) {
      return {
        success: false,
        error: adminError || "Failed to create admin client",
      }
    }

    // Generate a unique filename
    const fileExt = file.name.split(".").pop()
    const fileName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`

    // Convert File to ArrayBuffer for upload
    const arrayBuffer = await file.arrayBuffer()

    // Upload file to Supabase storage using admin client
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(fileName, arrayBuffer, {
        contentType: file.type,
        cacheControl: "3600",
        upsert: false,
      })

    if (uploadError) {
      console.error("Upload error:", uploadError)
      return { success: false, error: uploadError.message }
    }

    // For private buckets, return the file path instead of public URL
    // The signed URL will be generated when needed for display
    const fileUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${fileName}`

    return {
      success: true,
      url: fileUrl,
    }
  } catch (error) {
    console.error("File upload error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}

export async function uploadMultipleFiles(
  files: File[],
  bucket: string = "curation-inspiration",
  folder: string = "inspiration"
): Promise<{
  success: boolean
  urls: string[]
  errors: string[]
}> {
  const urls: string[] = []
  const errors: string[] = []

  for (const file of files) {
    const result = await uploadFileToSupabase(file, bucket, folder)

    if (result.success && result.url) {
      urls.push(result.url)
    } else {
      errors.push(result.error || `Failed to upload ${file.name}`)
    }
  }

  return {
    success: errors.length === 0,
    urls,
    errors,
  }
}

export async function getSignedUrlsForFiles(
  fileUrls: string[],
  bucket: string = "curation-inspiration",
  expiresIn: number = 3600 // 1 hour
): Promise<{ success: boolean; signedUrls: string[]; errors: string[] }> {
  const signedUrls: string[] = []
  const errors: string[] = []

  try {
    const { supabase, error: adminError } = await createAdminClient()

    if (adminError || !supabase) {
      return {
        success: false,
        signedUrls: [],
        errors: [adminError || "Failed to create admin client"],
      }
    }

    for (const fileUrl of fileUrls) {
      try {
        // Extract the file path from the full URL
        const url = new URL(fileUrl)
        const pathSegments = url.pathname.split("/")
        const filePath = pathSegments.slice(-2).join("/") // Get last two segments (folder/filename)

        const { data, error } = await supabase.storage
          .from(bucket)
          .createSignedUrl(filePath, expiresIn)

        if (error) {
          console.error("Error creating signed URL for", filePath, error)
          errors.push(
            `Failed to create signed URL for ${filePath}: ${error.message}`
          )
          // Keep original URL as fallback
          signedUrls.push(fileUrl)
        } else if (data?.signedUrl) {
          signedUrls.push(data.signedUrl)
        } else {
          errors.push(`No signed URL returned for ${filePath}`)
          // Keep original URL as fallback
          signedUrls.push(fileUrl)
        }
      } catch (error) {
        console.error("Error processing file URL", fileUrl, error)
        errors.push(
          `Error processing ${fileUrl}: ${error instanceof Error ? error.message : "Unknown error"}`
        )
        // Keep original URL as fallback
        signedUrls.push(fileUrl)
      }
    }

    return {
      success: errors.length === 0,
      signedUrls,
      errors,
    }
  } catch (error) {
    console.error("Failed to generate signed URLs:", error)
    return {
      success: false,
      signedUrls: fileUrls, // Return original URLs as fallback
      errors: [
        error instanceof Error ? error.message : "Unknown error occurred",
      ],
    }
  }
}
