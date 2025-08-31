import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { NextResponse } from "next/server"
import logger from "@squib/logger"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params
    
    // Verify user is authenticated
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Fetch agent data
    const agentResponse = await getAgentInfo(agentId, {
      withSettings: true,
      withCredentials: true,
      withLogs: true,
      withCharacter: true,
      withImages: true,
      withDocuments: true,
    })

    if (agentResponse.error || !agentResponse.data) {
      return NextResponse.json(
        { error: agentResponse.error || "Agent not found" },
        { status: 404 }
      )
    }

    // Verify user owns this agent
    if (agentResponse.data.userId !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    return NextResponse.json({
      agentData: agentResponse.data,
      userId: user.id,
    })
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    const { agentId } = await params.catch(() => ({ agentId: "unknown" }))
    
    logger.error("Failed to fetch agent knowledge data", { 
      endpoint: "/api/agent/[agentId]/knowledge-data", 
      method: "GET",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      agentId: agentId,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    })
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}