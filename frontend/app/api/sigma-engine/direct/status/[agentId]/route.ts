import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import logger from "@squib/logger"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { agentId } = await params

    // Proxy request to sigma-engine through agent-api
    const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
    if (!agentApiUrl) {
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      )
    }
    
    const response = await fetch(`${agentApiUrl}/sigma-engine/direct/status/${agentId}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.access_token}`,
      },
    })

    if (!response.ok) {
      const error = await response.text()
      return NextResponse.json(
        { error: `Failed to get direct chat status: ${error}` },
        { status: response.status }
      )
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    logger.error("Failed to proxy direct chat status request", { 
      endpoint: "/api/sigma-engine/direct/status/[agentId]", 
      method: "GET", 
      error: error instanceof Error ? error.message : String(error),
      agentId: (await params)?.agentId 
    })
    return NextResponse.json(
      { error: "Failed to get direct chat status" },
      { status: 500 }
    )
  }
}