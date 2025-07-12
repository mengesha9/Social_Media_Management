"use server"
import { db, actionsTable, eq, TwitterActionData } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export const updateActionContent = async (
  actionId: string,
  content: string,
  actionType: "post" | "reply" | "quote",
) => {
  try {
    const { data, error } = await getUserInfo()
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

    // Update the appropriate content field based on action type
    const updatedData = { ...currentAction.data } as TwitterActionData

    switch (updatedData.type) {
      case "post":
        updatedData.content.text = content
        break
      case "reply":
        updatedData.content = content
        break
      case "quote":
        updatedData.content = content
        break
      default:
        return { data: null, error: "Invalid action type" }
    }

    // Update the action with new content
    await db
      .update(actionsTable)
      .set({
        data: {
          client: "twitter",
          ...updatedData,
        },
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, actionId))

    return { data: true, error: null }
  } catch (error) {
    console.error("Error updating action content:", error)
    return { data: null, error: "Failed to update action content" }
  }
}
