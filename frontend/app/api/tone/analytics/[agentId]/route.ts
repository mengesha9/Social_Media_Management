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
    const timeframe = request.nextUrl.searchParams.get("timeframe") || "month"

    const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
    if (!agentApiUrl) {
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      )
    }

    const response = await fetch(
      `${agentApiUrl}/tone/analytics/${agentId}?timeframe=${timeframe}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      }
    )

    if (!response.ok) {
      const error = await response.text()
      logger.error("Failed to get tone analytics from agent-api", {
        agentId,
        status: response.status,
        error,
      })
      return NextResponse.json(
        { error: "Failed to fetch tone analytics" },
        { status: response.status }
      )
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    logger.error("Failed to proxy tone analytics request", {
      error: error instanceof Error ? error.message : String(error),
    })
    return NextResponse.json(
      { error: "Failed to fetch tone analytics" },
      { status: 500 }
    )
  }
}


