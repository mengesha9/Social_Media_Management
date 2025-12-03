import { getUserInfo } from "@/fetches/user/getUserInfo"
import { markLinkAsUsed } from "@/lib/reddit/link-tracker"
import { createClient } from "@/lib/supabase/server"
import { actionsTable, agentsTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"

/**
 * Retry endpoint for failed Reddit actions with user-selected link
 * Generates Reddit-appropriate title from article content
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ actionId: string }> },
) {
  try {
    const { actionId } = await params

    // Get Supabase session for authentication
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { url, flairId, flairText } = body

    if (!url) {
      return NextResponse.json({ error: "URL is required" }, { status: 400 })
    }

    // Fetch the action
    const actions = await db
      .select()
      .from(actionsTable)
      .where(eq(actionsTable.id, actionId))
      .limit(1)

    if (actions.length === 0) {
      return NextResponse.json({ error: "Action not found" }, { status: 404 })
    }

    const action = actions[0]

    // Verify user owns this action
    const agents = await db
      .select()
      .from(agentsTable)
      .where(eq(agentsTable.id, action.agentId))
      .limit(1)

    if (agents.length === 0 || agents[0].userId !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    const actionData = action.data as any

    // Call sigma-engine to generate Reddit title from URL (via Go API)
    let redditTitle = "Interesting article worth checking out"

    const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
    if (!agentApiUrl) {
      logger.error("Missing GO_API_URL configuration", {
        route: "/api/actions/[actionId]/retry",
        method: "POST",
        actionId,
      })
      // Continue with fallback title
    }

    logger.info("Attempting to generate Reddit title from article", {
      actionId,
      url,
      subreddit: actionData.subreddit,
    })

    if (agentApiUrl) {
      try {
        const sigmaResponse = await fetch(
          `${agentApiUrl}/sigma-engine/reddit/generate-post-title`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              url,
              subreddit: actionData.subreddit,
            }),
          },
        )

        if (sigmaResponse.ok) {
          const data = await sigmaResponse.json()
          redditTitle = data.title

          logger.info("Generated personable Reddit title via sigma-engine", {
            actionId,
            redditTitle,
            subreddit: actionData.subreddit,
            url,
          })
        } else {
          const errorText = await sigmaResponse.text()
          logger.warn("Sigma-engine failed to generate title, using fallback", {
            actionId,
            status: sigmaResponse.status,
            statusText: sigmaResponse.statusText,
            errorResponse: errorText,
            url,
          })
        }
      } catch (error) {
        logger.error("Failed to call sigma-engine for title generation", {
          actionId,
          url,
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        })
      }
    }

    // Mark this link as used to prevent reusing it
    await markLinkAsUsed(agents[0].id, url)

    // Update action with new data
    const updatedData = {
      ...actionData,
      url,
      title: redditTitle,
      postType: "link" as const,
      content: undefined, // Link posts don't have body content
      flairId: flairId || actionData.flairId,
      flairText: flairText || actionData.flairText,
      errorCode: undefined,
      errorMessage: undefined,
      availableFlairs: undefined,
      suggestedLinks: undefined,
      requiresUserInput: undefined,
    }

    await db
      .update(actionsTable)
      .set({
        status: "pending",
        data: updatedData,
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, actionId))

    logger.info("Updated Reddit action with generated title", {
      actionId,
      url,
      redditTitle,
      subreddit: actionData.subreddit,
    })

    return NextResponse.json({
      success: true,
      action: {
        ...action,
        status: "pending",
        data: updatedData,
        createdAt: action.createdAt.toISOString(),
        updatedAt: new Date().toISOString(),
      },
    })
  } catch (error) {
    const { actionId } = await params.catch(() => ({ actionId: "unknown" }))

    logger.error("Failed to retry action with link", {
      actionId,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })

    return NextResponse.json({ error: "Failed to retry action" }, { status: 500 })
  }
}
