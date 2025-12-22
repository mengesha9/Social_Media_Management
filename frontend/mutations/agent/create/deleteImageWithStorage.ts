"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { deleteFileFromSupabase } from "@/lib/supabase/storage"
import validateAgentAccess from "@/lib/utils/validateAgentAccess"
import { db, eq, imageUploadsTable } from "@squib/db"

export async function deleteImageWithStorage(fileId: string) {
  try {
    const { data: user, error: userError } = await getUserInfo({
      withAgents: true,
      withAgencyRole: true,
    })
    if (userError || !user) {
      return { data: null, error: "User not found" }
    }

    // First, get the image details to find the storage path
    const imageToDelete = await db.query.imageUploadsTable.findFirst({
      where: eq(imageUploadsTable.id, fileId),
    })

    if (!imageToDelete) {
      return { data: null, error: "Image not found" }
    }

    if (!imageToDelete.agentId) {
      return { data: null, error: "Image has no associated agent" }
    }

    // Validate agency access - requires admin role to modify knowledge
    const hasAccess = await validateAgentAccess(imageToDelete.agentId, user.id, "admin")
    if (!hasAccess) {
      return {
        data: null,
        error: "Unauthorized: You do not have permission to modify this agent's knowledge",
      }
    }

    // Delete from storage first
    const { success: storageDeleteSuccess, error: storageError } = await deleteFileFromSupabase(
      imageToDelete.path,
      "agent-create-files",
    )

    if (!storageDeleteSuccess) {
      // Continue to delete from database even if storage deletion fails
    }

    // Delete from database
    const result = await db.delete(imageUploadsTable).where(eq(imageUploadsTable.id, fileId))

    return { data: result, error: null }
  } catch (error) {
    return { data: null, error: "Failed to delete image" }
  }
}
