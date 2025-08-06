"use server"
import { db, actionsTable, eq } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export const updateActionContent = async (
  actionId: string,
  content: string,
  actionType: "post" | "reply" | "quote",
  variationIndex?: number, // -1 or undefined means original, 0+ means variation index
  onlyUpdateSelection?: boolean, // If true, only update selectedVariationIndex without changing content
) => {
  try {
    if (!actionId || typeof actionId !== "string") {
      return { data: null, error: "Invalid action ID" }
    }
    
    // Only validate content if we're actually updating it
    if (!onlyUpdateSelection) {
      if (!content || typeof content !== "string") {
        return { data: null, error: "Invalid content" }
      }
      
      const maxContentLength = 5000
      if (content.length > maxContentLength) {
        return { data: null, error: `Content exceeds maximum length of ${maxContentLength} characters` }
      }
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

    // Update the appropriate content field based on client and action type
    const updatedData = { ...currentAction.data } as any
    const client = currentAction.data.client || "twitter"

    // If only updating selection, just set the selectedVariationIndex
    if (onlyUpdateSelection) {
      if (variationIndex !== undefined && variationIndex >= 0) {
        // Just set the index without strict validation since variations might be in local state
        updatedData.selectedVariationIndex = variationIndex
      } else {
        // Clear selection (use original)
        updatedData.selectedVariationIndex = undefined
      }
    } else {
      // Check if we're editing a variation
      const isEditingVariation = variationIndex !== undefined && variationIndex >= 0

      if (isEditingVariation) {
        // Editing a variation
        if (!updatedData.variations || !Array.isArray(updatedData.variations)) {
          return { data: null, error: "No variations found to edit" }
        }
        
        if (variationIndex >= updatedData.variations.length) {
          return { data: null, error: "Invalid variation index" }
        }
        
        // Update the specific variation
        const contentKey = updatedData.type === "post" ? "post" : updatedData.type === "reply" ? "reply" : "quote"
        updatedData.variations[variationIndex] = {
          ...updatedData.variations[variationIndex],
          [contentKey]: content,
        }
        
        // Store which variation is selected so it gets used when approved
        updatedData.selectedVariationIndex = variationIndex
      } else {
        // When editing the original, clear the selected variation index
        updatedData.selectedVariationIndex = undefined
        // Editing the original content (existing logic)
        if (client === "linkedin") {
          // LinkedIn posts have content directly as a string
          updatedData.content = content
        } else {
          // Twitter posts have different structures based on type
          switch (updatedData.type) {
            case "post":
              if (typeof updatedData.content === "object" && updatedData.content.text !== undefined) {
                updatedData.content.text = content
              } else {
                updatedData.content = { text: content }
              }
              break
            case "reply":
            case "quote":
              updatedData.content = content
              break
            default:
              return { data: null, error: "Invalid action type" }
          }
        }
        
        // Also update the originalVersion if it exists
        if (updatedData.originalVersion) {
          const contentKey = updatedData.type === "post" ? "post" : updatedData.type === "reply" ? "reply" : "quote"
          updatedData.originalVersion[contentKey] = content
        }
      }
    }

    // Update the action with new content
    await db
      .update(actionsTable)
      .set({
        data: updatedData,
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, actionId))

    return { data: true, error: null }
  } catch (error) {
    console.error("Error updating action content:", error)
    return { data: null, error: "Failed to update action content" }
  }
}
