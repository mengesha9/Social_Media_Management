"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { deleteFileFromSupabase } from "@/lib/supabase/storage"
import { agentsTable, db, eq, InferSelectModel, videoUploadsTable } from "@squib/db"

export async function deleteVideoWithStorage(fileId: string) {
  try {
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !user) {
      return { data: null, error: "User not found" }
    }

    // First, get the video details to find the storage path
    const videoToDelete = await db.query.videoUploadsTable.findFirst({
      where: eq(videoUploadsTable.id, fileId),
    })

    if (!videoToDelete) {
      return { data: null, error: "Video not found" }
    }

    // Verify the video belongs to one of the user's agents
    const userAgentIds = user.agents.map((agent: InferSelectModel<typeof agentsTable>) => agent.id)
    if (videoToDelete.agentId && !userAgentIds.includes(videoToDelete.agentId)) {
      return { data: null, error: "Unauthorized" }
    }

    // Delete from storage first
    const { success: storageDeleteSuccess, error: storageError } = await deleteFileFromSupabase(
      videoToDelete.path,
      "agent-create-files",
    )

    if (!storageDeleteSuccess) {
      // Continue to delete from database even if storage deletion fails
    }

    // Delete from database
    const result = await db.delete(videoUploadsTable).where(eq(videoUploadsTable.id, fileId))

    return { data: result, error: null }
  } catch (error) {
    return { data: null, error: "Failed to delete video" }
  }
}
