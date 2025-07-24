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
