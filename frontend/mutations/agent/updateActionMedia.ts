"use server"
import { db, actionsTable, eq } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"

type UserMediaReference = {
  id: string
  url: string
  mimeType?: string
  path?: string
}

export const updateActionMedia = async (
  actionId: string,
  mediaReferences: UserMediaReference[],
  mediaType: "image" | "video" = "image"
) => {
  try {
    console.log("[updateActionMedia] Called with:", {
      actionId,
      mediaReferences,
      mediaType,
    })
    
    if (!actionId || typeof actionId !== "string") {
      return { data: null, error: "Invalid action ID" }
    }
    
    const { data, error } = await getUserInfo({ withAgents: true })
    if (error || !data) {
      return { data: null, error: "Failed to get user info" }
    }

    // First, get the current action data
    const [currentAction] = await db
      .select()
      .from(actionsTable)
      .where(eq(actionsTable.id, actionId))
      .limit(1)

    if (!currentAction) {
      return { data: null, error: "Action not found" }
    }
    
    const userOwnsAction = data.agents.some(agent => agent.id === currentAction.agentId)
    if (!userOwnsAction) {
      return { data: null, error: "Unauthorized: You don't have access to this action" }
    }

    // Check if action is already approved
    if (currentAction.status === "approved") {
      return { data: null, error: "Cannot edit approved actions" }
    }

    // Update the appropriate media field based on client and action type
    const updatedData = { ...currentAction.data } as any
    
    // Add media references to the action data
    if (mediaType === "image") {
      updatedData.imageData = mediaReferences
      
      // For LinkedIn, we need to update the content structure when adding images
      if (currentAction.client === "linkedin" && updatedData.content) {
        if (mediaReferences.length > 0) {
          // If images are being added, update content to image type
          updatedData.content = {
            type: "image",
            url: mediaReferences.map((ref) => ref.url),
            text: updatedData.content.text || updatedData.content,
          }
        } else {
          // If all images are removed, revert to text type
          updatedData.content = {
            type: "text",
            text: typeof updatedData.content === "string" ? updatedData.content : updatedData.content.text,
          }
        }
      }
    } else {
      updatedData.videoData = mediaReferences
    }

    // Update the action with new media references
    await db
      .update(actionsTable)
      .set({
        data: updatedData,
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, actionId))

    return { data: true, error: null }
  } catch (error) {
    console.error("Error updating action media:", error)
    return { data: null, error: "Failed to update action media" }
  }
}