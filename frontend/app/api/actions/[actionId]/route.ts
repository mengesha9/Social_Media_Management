import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createAdminClient } from "@/lib/supabase/admin"
import { actionsTable, agentsTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ actionId: string }> },
) {
  try {
    const { actionId } = await params

    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      logger.error("User not found in single action API", {
        endpoint: "/api/actions/[actionId]",
        method: "GET",
        error: userError,
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json({ error: "User not found", action: null }, { status: 401 })
    }

    if (!actionId) {
      logger.error("Action ID not provided in single action API", {
        endpoint: "/api/actions/[actionId]",
        method: "GET",
        userId: user.id,
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json({ error: "Action ID is required", action: null }, { status: 400 })
    }

    // Fetch the action
    const actions = await db
      .select()
      .from(actionsTable)
      .where(eq(actionsTable.id, actionId))
      .limit(1)

    if (actions.length === 0) {
      return NextResponse.json({ error: "Action not found", action: null }, { status: 404 })
    }

    const action = actions[0]

    // Verify user owns this action by checking the agent
    const agents = await db
      .select()
      .from(agentsTable)
      .where(eq(agentsTable.id, action.agentId))
      .limit(1)

    if (agents.length === 0 || agents[0].userId !== user.id) {
      logger.error("User does not own action", {
        endpoint: "/api/actions/[actionId]",
        method: "GET",
        userId: user.id,
        actionId,
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json({ error: "Unauthorized", action: null }, { status: 403 })
    }

    // Process media URLs if needed
    const supabase = createAdminClient()
    const actionData = action.data as any

    // Process variations if present
    if (actionData.variations && Array.isArray(actionData.variations)) {
      actionData.variations = await Promise.all(
        actionData.variations.map(async (variation: any) => {
          if (variation.imageData && Array.isArray(variation.imageData)) {
            variation.imageData = await Promise.all(
              variation.imageData.map(async (media: any) => {
                if (media.id && !media.url && media.path) {
                  const supabaseClient = await supabase
                  if (!supabaseClient.supabase) {
                    return media
                  }
                  const { data: signedUrlData } = await supabaseClient.supabase.storage
                    .from("user-media")
                    .createSignedUrl(media.path, 126144000)

                  return {
                    ...media,
                    url: signedUrlData?.signedUrl || media.url,
                  }
                }
                return media
              }),
            )
          }
          return variation
        }),
      )

      // Ensure selectedIndex exists
      if (typeof actionData.selectedIndex !== "number") {
        actionData.selectedIndex = 0
      }
    }

    // Process imageData if present
    if (actionData.imageData && Array.isArray(actionData.imageData)) {
      actionData.imageData = await Promise.all(
        actionData.imageData.map(async (media: any) => {
          if (media.id && !media.url && media.path) {
            const supabaseClient = await supabase
            if (!supabaseClient.supabase) {
              return media
            }
            const { data: signedUrlData } = await supabaseClient.supabase.storage
              .from("user-media")
              .createSignedUrl(media.path, 126144000)

            return {
              ...media,
              url: signedUrlData?.signedUrl || media.url,
            }
          }
          return media
        }),
      )
    }

    // Process videoData if present
    if (actionData.videoData && Array.isArray(actionData.videoData)) {
      actionData.videoData = await Promise.all(
        actionData.videoData.map(async (media: any) => {
          if (media.id && !media.url && media.path) {
            const supabaseClient = await supabase
            if (!supabaseClient.supabase) {
              return media
            }
            const { data: signedUrlData } = await supabaseClient.supabase.storage
              .from("user-media")
              .createSignedUrl(media.path, 126144000)

            return {
              ...media,
              url: signedUrlData?.signedUrl || media.url,
            }
          }
          return media
        }),
      )
    }

    return NextResponse.json({
      action: {
        ...action,
        data: actionData,
      },
      error: null,
    })
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    const { actionId } = await params.catch(() => ({ actionId: "unknown" }))

    logger.error("Database error in single action API", {
      endpoint: "/api/actions/[actionId]",
      method: "GET",
      userId: userData?.id || "unknown",
      actionId,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })
    return NextResponse.json({ error: "Failed to fetch action", action: null }, { status: 500 })
  }
}
