import { NextRequest, NextResponse } from "next/server"
import logger from "@squib/logger"
import { db, eq, leadsTable, leadEnrichmentJobsTable } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function GET(request: NextRequest) {
  try {
    const { data: user, error: userError } = await getUserInfo()
    
    if (userError || !user) {
      logger.warn("Unauthorized access attempt to leads API", {
        route: "/api/leads",
        method: "GET",
        error: userError
      })
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const agentId = searchParams.get("agentId")

    if (!agentId) {
      logger.warn("Missing agent ID in leads API request", {
        route: "/api/leads",
        method: "GET",
        userId: user.id
      })
      return NextResponse.json({ error: "Agent ID is required" }, { status: 400 })
    }

    logger.info("Fetching leads", {
      route: "/api/leads",
      method: "GET",
      userId: user.id,
      agentId
    })

    // Fetch leads for this agent with related character data
    const leads = await db.query.leadsTable.findMany({
      where: eq(leadsTable.agentId, agentId),
      with: {
        character: true,
        enrichmentJobs: {
          orderBy: (table, { desc }) => [desc(table.createdAt)],
          limit: 1,
        },
      },
      orderBy: (table, { desc }) => [desc(table.lastInteractionAt)],
    })

    logger.info("Leads fetched successfully", {
      route: "/api/leads",
      method: "GET",
      userId: user.id,
      agentId,
      leadCount: leads.length
    })

    return NextResponse.json({ 
      leads: leads.map(lead => ({
        ...lead,
        // Convert dates to strings for JSON serialization
        lastInteractionAt: lead.lastInteractionAt?.toISOString(),
        enrichedAt: lead.enrichedAt?.toISOString(),
        createdAt: lead.createdAt.toISOString(),
        updatedAt: lead.updatedAt.toISOString(),
      }))
    })
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    const { searchParams } = new URL(request.url)
    const agentId = searchParams.get("agentId")
    
    logger.error("Error fetching leads", {
      route: "/api/leads",
      method: "GET",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      agentId: agentId || "not-provided",
      error: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    })

    return NextResponse.json(
      { error: "Failed to fetch leads" },
      { status: 500 }
    )
  }
}