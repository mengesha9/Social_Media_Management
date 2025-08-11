"use server"

import { eq, InferSelectModel, agentsTable } from "@squib/db"
import { db, imageUploadsTable } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { deleteFileFromSupabase } from "@/lib/supabase/storage"

export async function deleteImageWithStorage(fileId: string) {
  try {
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !user) {
      console.error("Error getting user:", userError)
      return { data: null, error: "User not found" }
    }

    // First, get the image details to find the storage path
    const imageToDelete = await db.query.imageUploadsTable.findFirst({
      where: eq(imageUploadsTable.id, fileId),
    })

    if (!imageToDelete) {
      return { data: null, error: "Image not found" }
    }

    // Verify the image belongs to one of the user's agents
    const userAgentIds = user.agents.map((agent: InferSelectModel<typeof agentsTable>) => agent.id)
    if (imageToDelete.agentId && !userAgentIds.includes(imageToDelete.agentId)) {
      return { data: null, error: "Unauthorized" }
    }

    // Delete from storage first
    const { success: storageDeleteSuccess, error: storageError } = await deleteFileFromSupabase(
      imageToDelete.path,
      "agent-create-files"
    )

    if (!storageDeleteSuccess) {
      console.error("Error deleting from storage:", storageError)
      // Continue to delete from database even if storage deletion fails
    }

    // Delete from database
    const result = await db.delete(imageUploadsTable).where(eq(imageUploadsTable.id, fileId))

    return { data: result, error: null }
  } catch (error) {
    console.error("Error deleting image:", error)
    return { data: null, error: "Failed to delete image" }
  }
}