import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { db, eq, onboardingTable } from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> },
) {
  try {
    const { agentId } = await params

    // Get Supabase session for authentication
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Verify user authentication
    const { data: userData, error: userError } = await getUserInfo()
    if (!userData || userError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get onboarding data to verify ownership
    const onboarding = await db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.agentId, agentId),
    })

    if (!onboarding) {
      return NextResponse.json({ error: "Onboarding not found" }, { status: 404 })
    }

    // Verify user owns this agent
    if (onboarding.userId !== userData.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Call sigma-engine to generate suggestions (via Go API)
    const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
    if (!agentApiUrl) {
      logger.error("Missing GO_API_URL configuration", {
        route: "/api/agents/[agentId]/suggested-subreddits",
        method: "GET",
        agentId,
      })
      return NextResponse.json({
        subreddits: [
          "AskReddit",
          "technology",
          "programming",
          "entrepreneur",
          "business",
          "productivity",
        ],
      })
    }

    const sigmaResponse = await fetch(
      `${agentApiUrl}/sigma-engine/reddit/generate-subreddit-suggestions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ agentId }),
      },
    )

    if (!sigmaResponse.ok) {
      logger.error("Sigma engine failed to generate subreddit suggestions", {
        agentId,
        status: sigmaResponse.status,
      })
      return NextResponse.json({
        subreddits: [
          "AskReddit",
          "technology",
          "programming",
          "entrepreneur",
          "business",
          "productivity",
        ],
      })
    }

    const data = await sigmaResponse.json()

    return NextResponse.json({ subreddits: data.subreddits })
  } catch (error) {
    logger.error("Failed to get suggested subreddits", {
      error: error instanceof Error ? error.message : String(error),
    })
    return NextResponse.json({ error: "Failed to load suggestions" }, { status: 500 })
  }
}
