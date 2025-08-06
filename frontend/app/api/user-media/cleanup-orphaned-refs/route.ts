import { NextRequest, NextResponse } from "next/server"
import { db } from "@squib/db"
import { actionsTable, agentsTable } from "@squib/db"
import { eq, sql } from "drizzle-orm"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import * as Sentry from "@sentry/nextjs"

export async function POST(request: NextRequest) {
  try {
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { mediaIds } = await request.json()
    
    if (!Array.isArray(mediaIds) || mediaIds.length === 0) {
      return NextResponse.json({ error: "Invalid mediaIds array" }, { status: 400 })
    }

    console.log(`[Cleanup] Starting cleanup for media IDs:`, mediaIds)
    console.log(`[Cleanup] User ID:`, user.id)

    // First, let's get all actions for this user to debug
    const allUserActions = await db
      .select({
        actionId: actionsTable.id,
        data: actionsTable.data
      })
      .from(actionsTable)
      .innerJoin(agentsTable, eq(actionsTable.agentId, agentsTable.id))
      .where(eq(agentsTable.userId, user.id))

    console.log(`[Cleanup] Total actions for user:`, allUserActions.length)

    // Find actions with imageData
    const actionsWithMedia = allUserActions.filter(action => {
      const actionData = action.data as any
      return actionData.imageData && Array.isArray(actionData.imageData) && actionData.imageData.length > 0
    })

    console.log(`[Cleanup] Actions with media:`, actionsWithMedia.length)

    // Find actions with orphaned references
    const actionsWithOrphanedRefs = actionsWithMedia.filter(action => {
      const actionData = action.data as any
      return actionData.imageData.some((media: any) => mediaIds.includes(media.id))
    })

    console.log(`[Cleanup] Actions with orphaned references:`, actionsWithOrphanedRefs.length)

    if (actionsWithOrphanedRefs.length > 0) {
      console.log(`[Cleanup] Orphaned references found in actions:`, 
        actionsWithOrphanedRefs.map(a => ({ 
          actionId: a.actionId, 
          mediaIds: (a.data as any).imageData.map((m: any) => m.id) 
        }))
      )
    }

    // Update each action to remove the orphaned media references
    const updatePromises = actionsWithOrphanedRefs.map(async (actionRecord) => {
      const actionData = actionRecord.data as any
      
      if (actionData.imageData && Array.isArray(actionData.imageData)) {
        // Filter out the deleted media IDs
        const originalCount = actionData.imageData.length
        const cleanedImageData = actionData.imageData.filter(
          (media: any) => !mediaIds.includes(media.id)
        )
        
        console.log(`[Cleanup] Action ${actionRecord.actionId}: ${originalCount} -> ${cleanedImageData.length} media items`)
        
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
        
        console.log(`[Cleanup] Successfully cleaned ${originalCount - cleanedImageData.length} orphaned references from action ${actionRecord.actionId}`)
      }
    })

    await Promise.all(updatePromises)

    console.log(`[Cleanup] Completed cleanup for ${actionsWithOrphanedRefs.length} actions`)

    return NextResponse.json({ 
      success: true, 
      cleanedActions: actionsWithOrphanedRefs.length,
      totalUserActions: allUserActions.length,
      actionsWithMedia: actionsWithMedia.length,
      message: `Successfully cleaned orphaned media references from ${actionsWithOrphanedRefs.length} actions`
    })

  } catch (error) {
    console.error("Error cleaning up orphaned media references:", error)
    Sentry.captureException(error)
    return NextResponse.json(
      { error: "Failed to cleanup orphaned references" },
      { status: 500 }
    )
  }
}