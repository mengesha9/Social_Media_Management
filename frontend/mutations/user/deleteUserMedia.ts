import * as Sentry from "@sentry/nextjs"

export async function deleteUserMedia(mediaIds: string[]): Promise<{
  data: { success: boolean } | null
  error: string | null
}> {
  try {
    // Delete each media item
    const deletePromises = mediaIds.map(async (mediaId) => {
      const response = await fetch(`/api/user-media/${mediaId}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || `Failed to delete media ${mediaId}`)
      }

      return response.json()
    })

    await Promise.all(deletePromises)

    // Clean up orphaned media references in actions
    console.log('[DeleteUserMedia] Starting orphaned references cleanup for:', mediaIds)
    try {
      const cleanupResponse = await fetch('/api/user-media/cleanup-orphaned-refs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ mediaIds }),
      })

      if (cleanupResponse.ok) {
        const cleanupResult = await cleanupResponse.json()
        console.log('[DeleteUserMedia] Orphaned references cleanup result:', cleanupResult)
      } else {
        const errorText = await cleanupResponse.text()
        console.warn('[DeleteUserMedia] Failed to cleanup orphaned references:', errorText)
      }
    } catch (cleanupError) {
      console.warn('[DeleteUserMedia] Error during orphaned references cleanup:', cleanupError)
      // Don't fail the entire operation if cleanup fails
    }

    return {
      data: { success: true },
      error: null,
    }
  } catch (error) {
    console.error("Error deleting user media:", error)
    Sentry.captureException(error)
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to delete media",
    }
  }
}