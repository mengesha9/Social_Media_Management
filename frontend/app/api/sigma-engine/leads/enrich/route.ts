import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import logger from "@squib/logger"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()

    // Validate required fields
    if (!body.twitterUsername || !body.agentId) {
      return NextResponse.json(
        { error: "twitterUsername and agentId are required" },
        { status: 400 }
      )
    }

    // Proxy request to sigma-engine through agent-api
    const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
    if (!agentApiUrl) {
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      )
    }
    
    const response = await fetch(`${agentApiUrl}/sigma-engine/leads/enrich`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        userId: session.user.id,
        ...body,
      }),
      // Extend timeout for long-running enrichment process
      signal: AbortSignal.timeout(600000), // 10 minutes timeout
    })

    if (!response.ok) {
      const error = await response.text()
      return NextResponse.json(
        { error: `Failed to enrich lead: ${error}` },
        { status: response.status }
      )
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    const supabase = await createClient()
    const { data: { session } } = await supabase.auth.getSession()
    const body = await request.json().catch(() => ({ agentId: "unknown", twitterUsername: "unknown" }))
    
    logger.error("Failed to proxy leads enrich request", { 
      endpoint: "/api/sigma-engine/leads/enrich", 
      method: "POST",
      userId: session?.user?.id || "unknown",
      userEmail: session?.user?.email || "unknown",
      agentId: body?.agentId,
      twitterUsername: body?.twitterUsername,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    })
    return NextResponse.json(
      { error: "Failed to enrich lead" },
      { status: 500 }
    )
  }
}