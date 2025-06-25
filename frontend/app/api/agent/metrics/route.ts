import { getAgentMetrics } from "@/fetches/agent/getAgentMetrics"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const agentId = searchParams.get("agentId")
  const lengthParam = searchParams.get("length") || "24"
  const length = parseInt(lengthParam)

  if (!agentId) {
    return NextResponse.json(
      { error: "Agent ID is required" },
      { status: 400 }
    )
  }

  try {
    const { data, error } = await getAgentMetrics(agentId, length)

    if (error) {
      return NextResponse.json({ error }, { status: 400 })
    }

    return NextResponse.json({ data, error: null })
  } catch (error) {
    console.error("Error fetching agent metrics:", error)
    return NextResponse.json(
      { error: "Failed to fetch agent metrics" },
      { status: 500 }
    )
  }
} 