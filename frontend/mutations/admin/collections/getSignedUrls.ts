"use server"

import { getSignedUrlsForFiles } from "../../../lib/supabase/storage"

export async function generateSignedUrlsAction(fileUrls: string[]) {
  try {
    const result = await getSignedUrlsForFiles(fileUrls)
    return {
      success: true,
      signedUrls: result.signedUrls,
      errors: result.errors,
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
