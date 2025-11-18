import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import logger from "@squib/logger"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ presetId: string }> }
) {
  try {
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { presetId } = await params
    const body = await request.json()

    const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
    if (!agentApiUrl) {
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      )
    }

    const response = await fetch(
      `${agentApiUrl}/tone/presets/${presetId}/activate`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(body),
      }
    )

    if (!response.ok) {
      const error = await response.text()
      logger.error("Failed to activate tone preset via agent-api", {
        presetId,
        status: response.status,
        error,
      })
      return NextResponse.json(
        { error: "Failed to activate tone preset" },
        { status: response.status }
      )
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    logger.error("Failed to proxy activate tone preset request", {
      error: error instanceof Error ? error.message : String(error),
    })
    return NextResponse.json(
      { error: "Failed to activate tone preset" },
      { status: 500 }
    )
  }
}


