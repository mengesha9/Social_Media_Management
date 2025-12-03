import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createAdminClient } from "@/lib/supabase/admin"
import { actionsTable, agentsTable, and, db, eq } from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"

export type MediaItem = {
  id: string
  url: string
  mimeType?: string
  path?: string
  actionId: string
  actionType: string
  actionStatus: string
  actionContent?: string
  createdAt: Date
  isVideo: boolean
  variationIndex?: number
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> },
) {
  try {
    const agentId = (await params).agentId
    const { searchParams } = new URL(request.url)
    const statusFilter = searchParams.get("status")
    const typeFilter = searchParams.get("type")
    const actionTypeFilter = searchParams.get("actionType")

    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      logger.error("User not found in agent media API", {
        endpoint: "/api/agents/[agentId]/media",
        method: "GET",
        error: userError,
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json({ error: "User not found", data: null }, { status: 401 })
    }

    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent || agent.userId !== user.id) {
      logger.error("Agent not found or unauthorized", {
        endpoint: "/api/agents/[agentId]/media",
        method: "GET",
        userId: user.id,
        agentId,
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json(
        { error: "Agent not found or unauthorized", data: null },
        { status: 404 },
      )
    }

    const whereConditions = [eq(actionsTable.agentId, agentId)]

    if (statusFilter && statusFilter !== "all") {
      whereConditions.push(eq(actionsTable.status, statusFilter as any))
    }

    if (actionTypeFilter && actionTypeFilter !== "all") {
      whereConditions.push(eq(actionsTable.type, actionTypeFilter as any))
    }

    const actions = await db.query.actionsTable.findMany({
      where: and(...whereConditions),
      orderBy: (actions, { desc }) => [desc(actions.createdAt)],
    })

    const supabase = await createAdminClient()
    const allMedia: MediaItem[] = []

    for (const action of actions) {
      const actionData = action.data as any

      if (actionData.imageData && Array.isArray(actionData.imageData)) {
        for (const media of actionData.imageData) {
          const isVideo = media.mimeType?.startsWith("video/") || false

          if (typeFilter === "video" && !isVideo) continue
          if (typeFilter === "image" && isVideo) continue
          if (
            !typeFilter ||
            typeFilter === "all" ||
            (typeFilter === "video" && isVideo) ||
            (typeFilter === "image" && !isVideo)
          ) {
            let signedUrl = media.url

            if (!signedUrl && media.path && supabase.supabase) {
              const { data: signedUrlData } = await supabase.supabase.storage
                .from("user-media")
                .createSignedUrl(media.path, 126144000)

              signedUrl = signedUrlData?.signedUrl || media.url
            }

            if (signedUrl) {
              allMedia.push({
                id: media.id || `${action.id}-image-${allMedia.length}`,
                url: signedUrl,
                mimeType: media.mimeType,
                path: media.path,
                actionId: action.id,
                actionType: action.type,
                actionStatus: action.status,
                actionContent:
                  typeof actionData.content === "string"
                    ? actionData.content
                    : actionData.content?.text || "",
                createdAt: action.createdAt || new Date(),
                isVideo,
              })
            }
          }
        }
      }

      if (actionData.videoData && Array.isArray(actionData.videoData)) {
        for (const media of actionData.videoData) {
          if (typeFilter === "image") continue
          if (typeFilter === "video" || !typeFilter || typeFilter === "all") {
            let signedUrl = media.url

            if (!signedUrl && media.path && supabase.supabase) {
              const { data: signedUrlData } = await supabase.supabase.storage
                .from("user-media")
                .createSignedUrl(media.path, 126144000)

              signedUrl = signedUrlData?.signedUrl || media.url
            }

            if (signedUrl) {
              allMedia.push({
                id: media.id || `${action.id}-video-${allMedia.length}`,
                url: signedUrl,
                mimeType: media.mimeType,
                path: media.path,
                actionId: action.id,
                actionType: action.type,
                actionStatus: action.status,
                actionContent:
                  typeof actionData.content === "string"
                    ? actionData.content
                    : actionData.content?.text || "",
                createdAt: action.createdAt || new Date(),
                isVideo: true,
              })
            }
          }
        }
      }

      if (actionData.variations && Array.isArray(actionData.variations)) {
        for (let index = 0; index < actionData.variations.length; index++) {
          const variation = actionData.variations[index]
          if (variation.imageData && Array.isArray(variation.imageData)) {
            for (const media of variation.imageData) {
              const isVideo = media.mimeType?.startsWith("video/") || false

              if (typeFilter === "video" && !isVideo) continue
              if (typeFilter === "image" && isVideo) continue
              if (
                !typeFilter ||
                typeFilter === "all" ||
                (typeFilter === "video" && isVideo) ||
                (typeFilter === "image" && !isVideo)
              ) {
                let signedUrl = media.url

                if (!signedUrl && media.path && supabase.supabase) {
                  const { data: signedUrlData } = await supabase.supabase.storage
                    .from("user-media")
                    .createSignedUrl(media.path, 126144000)

                  signedUrl = signedUrlData?.signedUrl || media.url
                }

                if (signedUrl) {
                  allMedia.push({
                    id: media.id || `${action.id}-variation-${index}-${allMedia.length}`,
                    url: signedUrl,
                    mimeType: media.mimeType,
                    path: media.path,
                    actionId: action.id,
                    actionType: action.type,
                    actionStatus: action.status,
                    actionContent: variation.content || "",
                    createdAt: action.createdAt || new Date(),
                    isVideo,
                    variationIndex: index,
                  })
                }
              }
            }
          }
        }
      }
    }

    allMedia.sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })

    return NextResponse.json({
      data: {
        media: allMedia,
        total: allMedia.length,
      },
      error: null,
    })
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    logger.error("Error fetching agent media", {
      endpoint: "/api/agents/[agentId]/media",
      method: "GET",
      error: error instanceof Error ? error.message : String(error),
      userId: userData?.id,
      timestamp: new Date().toISOString(),
    })

    return NextResponse.json(
      {
        error: "Failed to fetch media",
        data: null,
      },
      { status: 500 },
    )
  }
}
