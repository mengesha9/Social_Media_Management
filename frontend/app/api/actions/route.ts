import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createAdminClient } from "@/lib/supabase/admin"
import {
  actionClassificationsTable,
  actionsTable,
  actionStatusEnum,
  actionTypeEnum,
  and,
  count,
  db,
  desc,
  eq,
  gte,
  inArray,
  KnowledgeCitation,
  lte,
  usersTable,
  type SQL,
} from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"

const normalizeKnowledgeCitations = (value: any): KnowledgeCitation[] => {
  if (!value || !Array.isArray(value)) {
    return []
  }

  return value
    .map((entry) => {
      if (typeof entry === "string") {
        const marker = entry.trim()
        if (!marker) {
          return null
        }
        return {
          marker,
          sourceName: marker,
        } as KnowledgeCitation
      }

      if (!entry || typeof entry !== "object") {
        return null
      }

      const marker = typeof entry.marker === "string" ? entry.marker.trim() : ""
      if (!marker) {
        return null
      }

      return {
        marker,
        sourceName:
          typeof entry.sourceName === "string" && entry.sourceName.trim().length > 0
            ? entry.sourceName.trim()
            : marker,
        snippet:
          typeof entry.snippet === "string" && entry.snippet.trim().length > 0
            ? entry.snippet.trim()
            : undefined,
        documentId:
          typeof entry.documentId === "string" && entry.documentId.trim().length > 0
            ? entry.documentId.trim()
            : undefined,
        sourceSlug:
          typeof entry.sourceSlug === "string" && entry.sourceSlug.trim().length > 0
            ? entry.sourceSlug.trim()
            : undefined,
      }
    })
    .filter((entry): entry is KnowledgeCitation => entry !== null)
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const agentId = searchParams.get("agentId")
    const actionType = searchParams.get("actionType")
    const approvalState = searchParams.get("approvalState")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const classificationIntent = searchParams.get("classificationIntent")
    const classificationPostType = searchParams.get("classificationPostType")
    const classificationTheme = searchParams.get("classificationTheme")
    const totalCountParam = searchParams.get("totalCount")
    const countWithFiltersParam = searchParams.get("countWithFilters")
    const approvalCountParam = searchParams.get("approvalCount")
    const approvalRateParam = searchParams.get("approvalRate")
    const pendingCountParam = searchParams.get("pendingCount")
    const limit = searchParams.get("limit")
    const offset = searchParams.get("offset")

    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      logger.error("User not found in actions API", {
        endpoint: "/api/actions",
        method: "GET",
        error: userError,
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json({ error: "User not found", data: null }, { status: 401 })
    }

    if (!agentId) {
      logger.error("Agent ID not provided in actions API", {
        endpoint: "/api/actions",
        method: "GET",
        userId: user.id,
        userEmail: user.email,
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json({ error: "Agent ID is required", data: null }, { status: 400 })
    }

    // construct filters
    const whereConditions: SQL[] = [eq(actionsTable.agentId, agentId)]

    if (actionType) {
      const actionTypeList = actionType.split(",") as (typeof actionTypeEnum.enumValues)[number][]
      whereConditions.push(inArray(actionsTable.type, actionTypeList))
    }

    if (approvalState) {
      const approvalStateList = approvalState.split(",")
      whereConditions.push(
        inArray(
          actionsTable.status,
          approvalStateList as (typeof actionStatusEnum.enumValues)[number][],
        ),
      )
    }

    if (startDate) {
      const startDateObj = new Date(startDate)
      whereConditions.push(gte(actionsTable.createdAt, startDateObj))
    }

    if (endDate) {
      const endDateObj = new Date(endDate)
      whereConditions.push(lte(actionsTable.createdAt, endDateObj))
    }

    if (classificationIntent) {
      whereConditions.push(eq(actionClassificationsTable.intent, classificationIntent))
    }

    if (classificationPostType) {
      whereConditions.push(eq(actionClassificationsTable.postType, classificationPostType))
    }

    if (classificationTheme) {
      whereConditions.push(eq(actionClassificationsTable.contentTheme, classificationTheme))
    }

    const counts = await getCounts(
      agentId,
      [
        totalCountParam ? "totalCount" : null,
        countWithFiltersParam ? "countWithFilters" : null,
        approvalCountParam ? "approvalCount" : null,
        approvalRateParam ? "approvalRate" : null,
        pendingCountParam ? "pendingCount" : null,
      ],
      whereConditions,
    )

    // early return guards
    if (!actionType || !approvalState) {
      return NextResponse.json(
        {
          data: {
            actions: [],
            ...counts,
          },
          error: null,
        },
        { status: 200 },
      )
    }

    if (startDate && endDate) {
      const startDateObj = new Date(startDate)
      const endDateObj = new Date(endDate)
      if (startDateObj.getTime() > endDateObj.getTime()) {
        return NextResponse.json(
          {
            data: {
              actions: [],
              ...counts,
            },
            error: null,
          },
          { status: 200 },
        )
      }
    }

    const actionRows = await db
      .select({
        action: actionsTable,
        classification: actionClassificationsTable,
      })
      .from(actionsTable)
      .leftJoin(
        actionClassificationsTable,
        eq(actionClassificationsTable.actionId, actionsTable.id),
      )
      .where(and(...whereConditions))
      .orderBy(desc(actionsTable.createdAt))
      .limit(limit ? parseInt(limit) : 100)
      .offset(offset ? parseInt(offset) : 0)

    const actions = actionRows.map((row) => ({
      ...row.action,
      classification: row.classification ?? undefined,
    }))

    const flaggedUserIds = Array.from(
      new Set(actions.map((action) => action.flaggedBy).filter((id): id is string => Boolean(id))),
    )

    let flaggedUsersMap: Record<string, { id: string; fullName: string; email: string }> = {}

    if (flaggedUserIds.length > 0) {
      const flaggedUsers = await db
        .select({
          id: usersTable.id,
          fullName: usersTable.fullName,
          email: usersTable.email,
        })
        .from(usersTable)
        .where(inArray(usersTable.id, flaggedUserIds))

      flaggedUsersMap = flaggedUsers.reduce<
        Record<string, { id: string; fullName: string; email: string }>
      >((acc, user) => {
        acc[user.id] = user
        return acc
      }, {})
    }

    // Generate signed URLs for any media in the actions
    const { supabase } = await createAdminClient()
    let actionsWithSignedUrls = actions

    if (supabase) {
      actionsWithSignedUrls = await Promise.all(
        actions.map(async (action) => {
          const actionData = action.data as any

          // Validate and fix action data structure for LinkedIn and Twitter
          // Ensure data.type is set from action table (important for placeholder-generated actions)
          if ((action.client === "linkedin" || action.client === "twitter") && actionData) {
            // Ensure actions have required type field (recover from action table if missing)
            if (!actionData.type && action.type) {
              logger.warn(
                `${action.client} action missing data.type, recovering from action.type`,
                {
                  actionId: action.id,
                  actionType: action.type,
                  agentId: action.agentId,
                  client: action.client,
                  dataKeys: Object.keys(actionData || {}),
                },
              )
              actionData.type = action.type
            }

            // Ensure client field is present
            if (!actionData.client) {
              actionData.client = action.client
            }

            // LinkedIn-specific content structure validation
            if (action.client === "linkedin") {
              // Ensure content structure is valid
              if (!actionData.content || typeof actionData.content !== "object") {
                const textContent =
                  typeof actionData === "string"
                    ? actionData
                    : actionData?.text || actionData?.content?.text || "[Content unavailable]"

                actionData.content = {
                  type: "text",
                  text: textContent,
                }
              }

              // Ensure variations array exists
              if (!Array.isArray(actionData.variations)) {
                actionData.variations = []
              }

              // Normalize knowledge citations on content and variations for consistent frontend rendering
              if (actionData.content && typeof actionData.content === "object") {
                const normalizedContentCitations = normalizeKnowledgeCitations(
                  (actionData.content as any).knowledgeCitations,
                )
                actionData.content.knowledgeCitations =
                  normalizedContentCitations.length > 0 ? normalizedContentCitations : undefined
              }

              actionData.variations = actionData.variations.map((variation: any) => {
                const normalizedVariationCitations = normalizeKnowledgeCitations(
                  variation?.knowledgeCitations,
                )
                return {
                  ...variation,
                  knowledgeCitations:
                    normalizedVariationCitations.length > 0
                      ? normalizedVariationCitations
                      : undefined,
                }
              })

              const normalizedRootCitations = normalizeKnowledgeCitations(
                (actionData as any).knowledgeCitations,
              )
              if (normalizedRootCitations.length > 0) {
                actionData.knowledgeCitations = normalizedRootCitations
              } else if ("knowledgeCitations" in actionData) {
                delete (actionData as any).knowledgeCitations
              }
            }
          }

          // Process imageData if present
          if (actionData.imageData && Array.isArray(actionData.imageData)) {
            actionData.imageData = await Promise.all(
              actionData.imageData.map(async (media: any) => {
                if (media.id && !media.url && media.path) {
                  // If we have an ID but no URL, fetch from user-media table
                  const { data: signedUrlData } = await supabase.storage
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
                  const { data: signedUrlData } = await supabase.storage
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

          return {
            ...action,
            data: actionData,
            flaggedByUser: action.flaggedBy ? (flaggedUsersMap[action.flaggedBy] ?? null) : null,
          }
        }),
      )
    }

    actionsWithSignedUrls = actionsWithSignedUrls.map((action) => ({
      ...action,
      flaggedByUser: action.flaggedBy ? (flaggedUsersMap[action.flaggedBy] ?? null) : null,
    }))

    // Filter out placeholders and actions without content for the actions tab
    // This ensures only actions with actual content are shown in the actions tab
    // Calendar tab should still show placeholders (handled separately)
    const actionsWithContent = actionsWithSignedUrls.filter((action) => {
      const actionData = action.data as any

      // Exclude placeholder actions
      if (actionData && typeof actionData === "object" && Boolean(actionData.placeholder)) {
        return false
      }

      // Exclude actions without content
      if (!actionData || typeof actionData !== "object") {
        return false
      }

      // Check if action has content based on type
      const hasContent = (() => {
        // For posts, replies, quotes - check content field
        if (action.type === "post" || action.type === "reply" || action.type === "quote") {
          // For Reddit posts specifically - check title or content
          if (action.type === "post" && action.client === "reddit") {
            if (
              actionData.title &&
              typeof actionData.title === "string" &&
              actionData.title.trim().length > 0
            ) {
              return true
            }
            if (
              actionData.content &&
              typeof actionData.content === "string" &&
              actionData.content.trim().length > 0
            ) {
              return true
            }
            return false
          }

          // For other posts, replies, quotes - check content field
          if (typeof actionData.content === "string" && actionData.content.trim().length > 0) {
            return true
          }
          if (
            actionData.content &&
            typeof actionData.content === "object" &&
            actionData.content.text
          ) {
            return (
              typeof actionData.content.text === "string" &&
              actionData.content.text.trim().length > 0
            )
          }
          // Check variations as fallback
          if (Array.isArray(actionData.variations) && actionData.variations.length > 0) {
            const firstVariation = actionData.variations[0]
            if (firstVariation && typeof firstVariation === "object" && firstVariation.content) {
              const varContent =
                typeof firstVariation.content === "string"
                  ? firstVariation.content
                  : firstVariation.content?.text
              return typeof varContent === "string" && varContent.trim().length > 0
            }
          }
          return false
        }

        // For comments - check content or text
        if (action.type === "comment") {
          if (typeof actionData.content === "string" && actionData.content.trim().length > 0) {
            return true
          }
          if (typeof actionData.text === "string" && actionData.text.trim().length > 0) {
            return true
          }
          return false
        }

        // For likes, reposts, etc. - they have target content, so consider them as having content
        if (
          action.type === "like" ||
          action.type === "repost" ||
          action.type === "upvote" ||
          action.type === "downvote"
        ) {
          return true
        }

        // Default: if we can't determine, include it (safer to show than hide)
        return true
      })()

      return hasContent
    })

    return NextResponse.json({
      data: {
        actions: actionsWithContent,
        ...counts,
      },
      error: null,
    })
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    const { searchParams } = new URL(request.url)
    const agentId = searchParams.get("agentId")

    logger.error("Database error in actions API", {
      endpoint: "/api/actions",
      method: "GET",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      agentId: agentId || "not-provided",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })
    return NextResponse.json({ error: "Failed to fetch actions", data: null }, { status: 500 })
  }
}

const getCounts = async (
  agentId: string,
  countConditions: (string | null)[],
  whereConditions: SQL[],
) => {
  try {
    const counts = {
      totalCount: undefined as number | undefined,
      countWithFilters: undefined as number | undefined,
      approvalCount: undefined as number | undefined,
      approvalRate: undefined as number | undefined,
      pendingCount: undefined as number | undefined,
    }
    const presentConditions = countConditions.filter(
      (condition): condition is string => condition !== null,
    )
    // get totalCount first, then get rates everything else in a promise.all that is conditional on the counts
    if (presentConditions.includes("totalCount") || presentConditions.includes("approvalRate")) {
      const [totalCount] = await db
        .select({ count: count() })
        .from(actionsTable)
        .leftJoin(
          actionClassificationsTable,
          eq(actionClassificationsTable.actionId, actionsTable.id),
        )
        .where(eq(actionsTable.agentId, agentId))
      counts.totalCount = totalCount.count || 0
    }

    const promises = []
    if (presentConditions.includes("approvalRate")) {
      promises.push(
        (async () => {
          const [approvalCount] = await db
            .select({ count: count() })
            .from(actionsTable)
            .where(and(eq(actionsTable.agentId, agentId), eq(actionsTable.status, "approved")))
          if (!approvalCount.count) {
            return { approvalRate: 0 }
          }
          return {
            approvalRate: approvalCount.count / (counts.totalCount || approvalCount.count),
          }
        })(),
      )
    }
    if (presentConditions.includes("approvalCount")) {
      promises.push(
        (async () => {
          const [approvalCount] = await db
            .select({ count: count() })
            .from(actionsTable)
            .where(and(eq(actionsTable.agentId, agentId), eq(actionsTable.status, "approved")))
          return { approvalCount: approvalCount.count || 0 }
        })(),
      )
    }
    if (presentConditions.includes("pendingCount")) {
      promises.push(
        (async () => {
          const [pendingCount] = await db
            .select({ count: count() })
            .from(actionsTable)
            .where(and(eq(actionsTable.agentId, agentId), eq(actionsTable.status, "pending")))
          return { pendingCount: pendingCount.count || 0 }
        })(),
      )
    }
    if (presentConditions.includes("countWithFilters")) {
      promises.push(
        (async () => {
          const [filterCount] = await db
            .select({ count: count() })
            .from(actionsTable)
            .leftJoin(
              actionClassificationsTable,
              eq(actionClassificationsTable.actionId, actionsTable.id),
            )
            .where(and(...whereConditions))
          return { countWithFilters: filterCount.count || 0 }
        })(),
      )
    }

    const results = await Promise.all(promises)

    results.forEach((result) => {
      Object.assign(counts, result)
    })

    return counts
  } catch (error) {
    logger.error("Error calculating action counts", {
      context: "getCounts",
      agentId,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })

    // Return default counts on error
    return {
      totalCount: 0,
      countWithFilters: 0,
      approvalCount: 0,
      approvalRate: 0,
      pendingCount: 0,
    }
  }
}
