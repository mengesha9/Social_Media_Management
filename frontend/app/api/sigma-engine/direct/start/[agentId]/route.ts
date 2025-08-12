import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import logger from "@squib/logger"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  let userId: string | undefined
  let agentId: string | undefined
  
  try {
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      logger.warn("Unauthorized attempt to start direct chat", {
        route: "/api/sigma-engine/direct/start/[agentId]",
        method: "POST"
      })
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    userId = session.user.id
    agentId = (await params).agentId
    const body = await request.json()

    logger.info("Starting direct chat", {
      route: "/api/sigma-engine/direct/start/[agentId]",
      method: "POST",
      userId,
      agentId
    })

    // Proxy request to sigma-engine through agent-api
    const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
    if (!agentApiUrl) {
      logger.error("Missing GO_API_URL configuration", {
        route: "/api/sigma-engine/direct/start/[agentId]",
        method: "POST",
        userId,
        agentId
      })
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      )
    }
    
    const response = await fetch(`${agentApiUrl}/direct/start/${agentId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        userId: session.user.id,
        ...body,
      }),
    })

    if (!response.ok) {
      const error = await response.text()
      logger.error("Direct chat start failed at agent-api", {
        route: "/api/sigma-engine/direct/start/[agentId]",
        method: "POST",
        userId,
        agentId,
        status: response.status,
        error
      })
      return NextResponse.json(
        { error: `Failed to start direct chat: ${error}` },
        { status: response.status }
      )
    }

    const data = await response.json()
    
    logger.info("Direct chat started successfully", {
      route: "/api/sigma-engine/direct/start/[agentId]",
      method: "POST",
      userId,
      agentId
    })
    
    return NextResponse.json(data)
  } catch (error) {
    logger.error("Direct chat start proxy error", {
      route: "/api/sigma-engine/direct/start/[agentId]",
      method: "POST",
      userId,
      agentId,
      error: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined
    })
    return NextResponse.json(
      { error: "Failed to start direct chat" },
      { status: 500 }
    )
  }
}