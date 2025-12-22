"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { checkAgentAccess } from "@/utils/checkAgentAccess"
import { actionsTable, db, eq } from "@squib/db"

export const updateRedditPostTitle = async (actionId: string, title: string) => {
  try {
    if (!actionId || typeof actionId !== "string") {
      return { data: null, error: "Invalid action ID" }
    }

    if (!title || typeof title !== "string") {
      return { data: null, error: "Invalid title" }
    }

    const maxTitleLength = 300 // Reddit's max title length
    if (title.length > maxTitleLength) {
      return { data: null, error: `Title exceeds maximum length of ${maxTitleLength} characters` }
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

    // Verify this is a Reddit post
    const actionData = currentAction.data as any
    if (actionData.client !== "reddit" || actionData.type !== "post") {
      return { data: null, error: "This action is not a Reddit post" }
    }

    // Update the title
    const updatedData = {
      ...actionData,
      title: title,
    }

    // Update the action with new title
    await db
      .update(actionsTable)
      .set({
        data: updatedData,
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, actionId))

    return { data: true, error: null }
  } catch (error) {
    return { data: null, error: "Failed to update Reddit post title" }
  }
}
