import { getAgentActionsWithFilters } from "@/fetches/agent/getAgentActions"
import logger from "@squib/logger"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  let userId: string | undefined
  let agentId: string | undefined
  
  try {
    const { data: user, error: userError } = await getUserInfo()
    
    if (userError || !user) {
      logger.warn("Unauthorized access to analytics API", {
        route: "/api/analytics",
        method: "POST",
        error: userError
      })
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    userId = user.id
    const body = await request.json()
    agentId = body.agentId
    const { page, filters, type, sort } = body

    if (!agentId) {
      logger.warn("Missing agent ID in analytics request", {
        route: "/api/analytics",
        method: "POST",
        userId
      })
      return NextResponse.json(
        { error: "Agent ID is required" },
        { status: 400 }
      )
    }

    if (!filters) {
      logger.warn("Missing filters in analytics request", {
        route: "/api/analytics",
        method: "POST",
        userId,
        agentId
      })
      return NextResponse.json(
        { error: "Filters are required" },
        { status: 400 }
      )
    }

    logger.info("Fetching analytics data", {
      route: "/api/analytics",
      method: "POST",
      userId,
      agentId,
      page,
      type,
      sort
    })

    const actions = await getAgentActionsWithFilters(
      agentId,
      type,
      filters,
      parseInt(page),
      sort
    )

    logger.info("Analytics data fetched successfully", {
      route: "/api/analytics",
      method: "POST",
      userId,
      agentId,
      actionsCount: actions ? Object.keys(actions).length : 0
    })

    return NextResponse.json(
      actions || {
        All: [],
        Posts: [],
        Replies: [],
        Interactions: [],
      }
    )
  } catch (error) {
    logger.error("Error fetching analytics data", {
      route: "/api/analytics",
      method: "POST",
      userId,
      agentId,
      error: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined
    })
    return NextResponse.json(
      { error: "Failed to fetch analytics data" },
      { status: 500 }
    )
  }
}
