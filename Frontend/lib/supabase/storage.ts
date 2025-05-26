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

    // Get public URL
    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(fileName)

    return {
      success: true,
      url: urlData.publicUrl,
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
