import { agentsTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import { NextRequest } from "next/server"
import { NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    const userId = request.nextUrl.searchParams.get("userId")

    if (!userId) {
      return NextResponse.json(
        { status: [], error: "User ID is required" },
        { status: 400 }
      )
    }

    const agents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
    })

    const status = agents.map((agent) => ({
      id: agent.id,
      status: agent.status,
      lastActivity: agent.lastActivity,
      statusReason: agent.statusReason,
    }))

    return NextResponse.json({ status, error: null })
  } catch (error) {
    logger.error("[api/status] Error getting agent status:", error)
    return NextResponse.json(
      { status: [], error: "Internal server error" },
      { status: 500 }
    )
  }
}
