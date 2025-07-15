import { NextRequest, NextResponse } from "next/server"
import { db, brigsTable, eq } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ agent_id: string }> }
) {
  try {
    const agentId = (await params).agent_id

    const { data, error } = await getUserInfo()
    if (error || !data) {
      return NextResponse.json({ error: "User not found" }, { status: 401 })
    }

    const userAgentIds = data.agents.map((agent) => agent.id)
    if (!userAgentIds.includes(agentId)) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 })
    }

    const brigs = await db.query.brigsTable.findMany({
      where: eq(brigsTable.agentId, agentId),
    })

    return NextResponse.json({ data: brigs, error: null })
  } catch (error) {
    console.error("Error fetching brigs:", error)
    return NextResponse.json(
      { error: "Failed to fetch brigs" },
      { status: 500 }
    )
  }
}
