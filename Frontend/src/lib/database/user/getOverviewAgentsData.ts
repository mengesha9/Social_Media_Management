import { db } from "@/db"
import { agentsTable } from "@/db/schema/agent/agent-schema"
import { actionsTable } from "@/db/schema/actions/action-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { desc, eq, sql, inArray } from "drizzle-orm"
import { ActivityContent } from "@/features/agents/components/recent-activities"

export default async function getOverviewAgentsData() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (!data.user) {
    console.error("Error getting user:", error)
    return null
  }

  const userId = data.user.id

  try {
    const [agents, totalCount] = await Promise.all([
      db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, userId),
        orderBy: desc(agentsTable.updatedAt),
        limit: 6,
      }),
      db
        .select({ count: sql<number>`count(*)` })
        .from(agentsTable)
        .where(eq(agentsTable.userId, userId))
        .then((result) => result[0].count),
    ])

    if (agents.length === 0) {
      return { agents, totalCount, totalInteractions: 0, recentActivities: [] }
    }

    const agentIds = agents.map((agent) => agent.id)

    const [totalInteractionsResult, recentActionsResult] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(actionsTable)
        .where(inArray(actionsTable.agentId, agentIds))
        .then((result) => result[0].count),

      db.query.actionsTable.findMany({
        where: inArray(actionsTable.agentId, agentIds),
        orderBy: desc(actionsTable.createdAt),
        limit: 4,
        with: {
          agent: true,
        },
      }),
    ])

    const recentActivities: ActivityContent[] = recentActionsResult.map(
      (action) => {
        let profileName = "Unknown Profile"
        let platform = "x"

        if (action.data && typeof action.data === "object") {
          const data = action.data as any

          if (data.client && typeof data.client === "string") {
            platform = data.client.toLowerCase()
          } else if (action.client) {
            platform = action.client.toLowerCase()
          }

          // Get the profile name
          profileName = data.username || data.name || data.user || platform
        }

        return {
          actionId: action.id,
          timestamp: action.createdAt.toISOString(),
          agentName: action.agent?.name || "Unknown Agent",
          profile: profileName,
          type: action.type,
          platform: platform,
          agentId: action.agentId,
        }
      }
    )

    const interactionPercentageChange = 0

    return {
      agents,
      totalCount,
      totalInteractions: totalInteractionsResult,
      recentActivities,
      interactionPercentageChange,
    }
  } catch (error) {
    console.error("Error fetching agents:", error)
    return null
  }
}
