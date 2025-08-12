import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentUserLogsTable, eq, db, gte, inArray, lte, and, desc, count, InferSelectModel, agentsTable } from "@squib/db"
import { NextRequest, NextResponse } from "next/server"
import logger from "@squib/logger"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const agentId = searchParams.get("agentId")
    const severity = searchParams.get("severity")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const errorCount = searchParams.get("errorCount")
    const warningCount = searchParams.get("warningCount")
    const infoCount = searchParams.get("infoCount")
    

    if (!agentId) {
      const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
      logger.error("Agent ID is required for errors API", { 
        endpoint: "/api/errors", 
        method: "GET",
        userId: userData?.id || "unknown",
        userEmail: userData?.email || "unknown",
        timestamp: new Date().toISOString()
      })
      return NextResponse.json({ data: null, error: "Agent ID is required" }, { status: 400 })
    }
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !user) {
      logger.error("User not found for errors API", { 
        endpoint: "/api/errors", 
        method: "GET", 
        error: userError,
        timestamp: new Date().toISOString()
      })
      return NextResponse.json({ data: null, error: "User not found" }, { status: 401 })
    }
    if (!user.agents.some((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)) {
      logger.error("User unauthorized to access agent", { 
        endpoint: "/api/errors", 
        method: "GET", 
        agentId,
        userId: user.id,
        userEmail: user.email,
        timestamp: new Date().toISOString()
      })
      return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 })
    }

    const whereConditions = [eq(agentUserLogsTable.agentId, agentId)]
    if (severity) {
      const severityArray = severity.split(",") as ("error" | "warn" | "info" | "other")[]
      whereConditions.push(inArray(agentUserLogsTable.level, severityArray))
    }
    if (startDate) {
      whereConditions.push(gte(agentUserLogsTable.createdAt, new Date(startDate)))
    }
    if (endDate) {
      whereConditions.push(lte(agentUserLogsTable.createdAt, new Date(endDate)))
    }

    const counts = {
      errorCount: undefined as number | undefined,
      warningCount: undefined as number | undefined,
      infoCount: undefined as number | undefined,
    }

    if (errorCount) {
      const [dbErrorCount] = await db
        .select({ count: count() })
        .from(agentUserLogsTable)
        .where(and(eq(agentUserLogsTable.agentId, agentId), eq(agentUserLogsTable.level, "error")))
      counts.errorCount = dbErrorCount.count || 0
    }
    if (warningCount) {
      const [dbWarningCount] = await db
        .select({ count: count() })
        .from(agentUserLogsTable)
        .where(and(eq(agentUserLogsTable.agentId, agentId), eq(agentUserLogsTable.level, "warn")))
      counts.warningCount = dbWarningCount.count || 0
    }
    if (infoCount) {
      const [dbInfoCount] = await db
        .select({ count: count() })
        .from(agentUserLogsTable)
        .where(and(eq(agentUserLogsTable.agentId, agentId), eq(agentUserLogsTable.level, "info")))
      counts.infoCount = dbInfoCount.count || 0
    }

    // Remove the early return when no severity is provided
    // The query should work with or without severity filters

    if (startDate && endDate) {
      const startDateObj = new Date(startDate)
      const endDateObj = new Date(endDate)
      if (startDateObj.getTime() > endDateObj.getTime()) {
        return NextResponse.json(
          {
            data: {
              errors: [],
              ...counts,
            },
            error: null,
          },
          { status: 200 },
        )
      }
    }

    
    const errors = await db
      .select()
      .from(agentUserLogsTable)
      .where(and(...whereConditions))
      .orderBy(desc(agentUserLogsTable.createdAt))
      .limit(50)
      
    return NextResponse.json({
      data: {
        errors,
        ...counts,
      },
      error: null,
    })
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    const { searchParams } = new URL(request.url)
    const agentId = searchParams.get("agentId")
    
    logger.error("Failed to fetch errors from database", { 
      endpoint: "/api/errors", 
      method: "GET",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      agentId: agentId || "not-provided",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    })
    return NextResponse.json({ data: null, error: "Failed to fetch errors" }, { status: 500 })
  }
}
