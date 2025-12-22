"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { checkAgentAccess } from "@/utils/checkAgentAccess"
import { actionsTable, db, eq } from "@squib/db"
import logger from "@squib/logger"

export const updateActionContent = async (
  actionId: string,
  content: string,
  actionType: "post" | "reply" | "quote" | "dm",
  selectedIndex: number = 0,
  onlyUpdateSelection?: boolean, // If true, only update selectedIndex without changing content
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
        return {
          data: null,
          error: `Content exceeds maximum length of ${maxContentLength} characters`,
        }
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

    const { hasAccess, error: accessError } = await checkAgentAccess(
      currentAction.agentId,
      data.id,
      "write",
    )
    if (!hasAccess) {
      return {
        data: null,
        error: accessError || "Unauthorized: You don't have access to this action",
      }
    }

    // Check if action is already approved
    if (currentAction.status === "approved") {
      return { data: null, error: "Cannot edit approved actions" }
    }

    // Update the appropriate content field based on client and action type
    const updatedData = { ...currentAction.data } as any
    const client = currentAction.data.client || "twitter"

    // If only updating selection, just set the selectedIndex
    if (onlyUpdateSelection) {
      updatedData.selectedIndex = selectedIndex

      // Track tone variant selection if tone metadata exists
      const selectedVariation = updatedData.variations?.[selectedIndex]
      if (selectedVariation?.tone?.label) {
        // Import dynamically to avoid circular dependencies
        import("@/mutations/agent/tone/trackToneSelection")
          .then(({ trackToneSelection }) =>
            trackToneSelection(actionId, selectedVariation.tone.label),
          )
          .catch(() => {}) // Silent fail - don't block user action
      }
    } else {
      // Ensure variations array exists and is not empty
      if (
        !updatedData.variations ||
        !Array.isArray(updatedData.variations) ||
        updatedData.variations.length === 0
      ) {
        // Initialize variations with just the original if missing or empty
        const originalContent =
          client === "linkedin"
            ? updatedData.content
            : updatedData.type === "post" && typeof updatedData.content === "object"
              ? updatedData.content.text
              : updatedData.content

        updatedData.variations = [
          {
            content: originalContent || content,
            thought: "Original version",
            isOriginal: true,
          },
        ]
      }

      // Check if we're editing within bounds (after ensuring array is initialized)
      if (selectedIndex >= updatedData.variations.length) {
        // If index is out of bounds, expand the array
        logger.info("Expanding variations array", {
          currentLength: updatedData.variations.length,
          newLength: selectedIndex + 1,
          actionId,
        })
        while (updatedData.variations.length <= selectedIndex) {
          updatedData.variations.push({
            content: content,
            thought: "AI rewritten version",
            isOriginal: false,
          })
        }
      }

      // Update the specific variation's content
      updatedData.variations[selectedIndex] = {
        ...updatedData.variations[selectedIndex],
        content: content,
      }

      // Update the main content if it's the original (index 0)
      if (selectedIndex === 0) {
        if (client === "linkedin") {
          // LinkedIn posts have content directly as a string
          updatedData.content = content
        } else {
          // Twitter posts have different structures based on type
          switch (updatedData.type) {
            case "post":
              if (
                typeof updatedData.content === "object" &&
                updatedData.content.text !== undefined
              ) {
                updatedData.content.text = content
              } else {
                updatedData.content = { type: "text", text: content }
              }
              break
            case "reply":
            case "quote":
              updatedData.content = content
              break
            case "dm":
              updatedData.message = content
              break
            default:
              return { data: null, error: "Invalid action type" }
          }
        }
      }

      // Store which variation is selected
      updatedData.selectedIndex = selectedIndex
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
    return { data: null, error: "Failed to update action content" }
  }
}
