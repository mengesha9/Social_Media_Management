import { NextRequest, NextResponse } from "next/server"
import { db } from "@squib/db"
import { actionsTable, agentsTable } from "@squib/db"
import { eq, sql } from "drizzle-orm"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import * as Sentry from "@sentry/nextjs"
import logger from "@squib/logger"

export async function POST(request: NextRequest) {
  let userId: string | undefined
  try {
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    userId = user.id

    const { mediaIds } = await request.json()
    
    if (!Array.isArray(mediaIds) || mediaIds.length === 0) {
      return NextResponse.json({ error: "Invalid mediaIds array" }, { status: 400 })
    }

    // First, let's get all actions for this user to debug
    const allUserActions = await db
      .select({
        actionId: actionsTable.id,
        data: actionsTable.data
      })
      .from(actionsTable)
      .innerJoin(agentsTable, eq(actionsTable.agentId, agentsTable.id))
      .where(eq(agentsTable.userId, user.id))

    // Find actions with imageData
    const actionsWithMedia = allUserActions.filter(action => {
      const actionData = action.data as any
      return actionData.imageData && Array.isArray(actionData.imageData) && actionData.imageData.length > 0
    })

    // Find actions with orphaned references
    const actionsWithOrphanedRefs = actionsWithMedia.filter(action => {
      const actionData = action.data as any
      return actionData.imageData.some((media: any) => mediaIds.includes(media.id))
    })

    // Update each action to remove the orphaned media references
    const updatePromises = actionsWithOrphanedRefs.map(async (actionRecord) => {
      const actionData = actionRecord.data as any
      
      if (actionData.imageData && Array.isArray(actionData.imageData)) {
        // Filter out the deleted media IDs
        const originalCount = actionData.imageData.length
        const cleanedImageData = actionData.imageData.filter(
          (media: any) => !mediaIds.includes(media.id)
        )
        
        // Update the action with cleaned data
        const updatedData = {
          ...actionData,
          imageData: cleanedImageData
        }
        
        await db
          .update(actionsTable)
          .set({ 
            data: updatedData,
            updatedAt: new Date()
          })
          .where(eq(actionsTable.id, actionRecord.actionId))
      }
    })

    await Promise.all(updatePromises)

    return NextResponse.json({ 
      success: true, 
      cleanedActions: actionsWithOrphanedRefs.length,
      totalUserActions: allUserActions.length,
      actionsWithMedia: actionsWithMedia.length,
      message: `Successfully cleaned orphaned media references from ${actionsWithOrphanedRefs.length} actions`
    })

  } catch (error) {
    logger.error("Error cleaning up orphaned media references", { error, endpoint: "/api/user-media/cleanup-orphaned-refs", method: "POST", userId })
    Sentry.captureException(error)
    return NextResponse.json(
      { error: "Failed to cleanup orphaned references" },
      { status: 500 }
    )
  }
}