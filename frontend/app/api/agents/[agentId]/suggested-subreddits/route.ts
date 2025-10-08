import { NextRequest, NextResponse } from "next/server"
import { db, eq, onboardingTable } from "@squib/db"
import logger from "@squib/logger"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params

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

    // Call sigma-engine to generate suggestions
    const sigmaResponse = await fetch(`${process.env.SIGMA_ENGINE_URL}/reddit/generate-subreddit-suggestions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sigma-Secret": process.env.SIGMA_SECRET!,
      },
      body: JSON.stringify({ agentId }),
    })

    if (!sigmaResponse.ok) {
      logger.error("Sigma engine failed to generate subreddit suggestions", {
        agentId,
        status: sigmaResponse.status,
      })
      return NextResponse.json({ 
        subreddits: ["AskReddit", "technology", "programming", "entrepreneur", "business", "productivity"] 
      })
    }

    const data = await sigmaResponse.json()
    
    return NextResponse.json({ subreddits: data.subreddits })
  } catch (error) {
    logger.error("Failed to get suggested subreddits", {
      error: error instanceof Error ? error.message : String(error),
    })
    return NextResponse.json(
      { error: "Failed to load suggestions" },
      { status: 500 }
    )
  }
}

