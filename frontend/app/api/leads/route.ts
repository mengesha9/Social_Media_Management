import { NextRequest, NextResponse } from "next/server"
import { db, eq, leadsTable, leadEnrichmentJobsTable } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function GET(request: NextRequest) {
  try {
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const agentId = searchParams.get("agentId")

    if (!agentId) {
      return NextResponse.json({ error: "Agent ID is required" }, { status: 400 })
    }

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
    console.error("Error fetching leads:", error)
    return NextResponse.json(
      { error: "Failed to fetch leads" },
      { status: 500 }
    )
  }
}