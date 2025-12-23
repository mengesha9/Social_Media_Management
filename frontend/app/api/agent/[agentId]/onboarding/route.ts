import { getUserInfo } from "@/fetches/user/getUserInfo"
import { checkAgentAccess } from "@/utils/checkAgentAccess"
import { db, eq, onboardingTable } from "@squib/db"
import logger from "@squib/logger"
import { NextResponse } from "next/server"

export async function GET(request: Request, { params }: { params: Promise<{ agentId: string }> }) {
  try {
    const { agentId } = await params

    // Verify user is authenticated
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check if user has read access to this agent (includes agency viewers)
    const { hasAccess, error: accessError } = await checkAgentAccess(agentId, user.id, "read")
    if (!hasAccess) {
      return NextResponse.json({ error: accessError || "Unauthorized" }, { status: 403 })
    }

    // Fetch onboarding data
    const onboarding = await db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.agentId, agentId),
    })

    if (!onboarding) {
      return NextResponse.json({ error: "Onboarding data not found" }, { status: 404 })
    }

    return NextResponse.json({
      data: onboarding,
    })
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    const { agentId } = await params.catch(() => ({ agentId: "unknown" }))

    logger.error("Failed to fetch onboarding data", {
      endpoint: "/api/agent/[agentId]/onboarding",
      method: "GET",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      agentId: agentId,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
