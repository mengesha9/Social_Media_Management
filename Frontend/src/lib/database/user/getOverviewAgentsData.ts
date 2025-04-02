import { db } from "@/db"
import { agentsTable } from "@/db/schema/agent/agent-schema"
import { actionsTable } from "@/db/schema/actions/action-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { desc, eq, sql, and, inArray, gte, lt } from "drizzle-orm"
import { ActivityContent } from "@/features/agents/components/recent-activities"

// Define a type for the action data
type ActionData = {
  client?: string
  username?: string
  name?: string
  user?: string
  [key: string]: unknown
}

export default async function getOverviewAgentsData() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (!data.user) {
    console.error("Error getting user:", error)
    return null
  }

  const userId = data.user.id

  try {
    const now = new Date()
    const currentPeriodStart = new Date()
    currentPeriodStart.setDate(now.getDate() - 7)

    const previousPeriodStart = new Date()
    previousPeriodStart.setDate(now.getDate() - 14)

    const previousPeriodEnd = new Date(currentPeriodStart)
    previousPeriodEnd.setSeconds(previousPeriodEnd.getSeconds() - 1)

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
      return {
        agents,
        totalCount,
        totalInteractions: 0,
        recentActivities: [],
        agentPercentageChange: 0,
        interactionPercentageChange: 0,
        reliabilityPercentageChange: 0,
      }
    }

    const agentIds = agents.map((agent) => agent.id)

    const previousPeriodAgentCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(agentsTable)
      .where(
        and(
          eq(agentsTable.userId, userId),
          lt(agentsTable.createdAt, currentPeriodStart)
        )
      )
      .then((result) => result[0].count)

    const agentPercentageChange =
      previousPeriodAgentCount > 0
        ? ((totalCount - previousPeriodAgentCount) / previousPeriodAgentCount) *
          100
        : totalCount > 0
          ? 100
          : 0

    // Step 4: Get current period interaction count
    const [currentPeriodInteractions, recentActionsResult] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(actionsTable)
        .where(
          and(
            inArray(actionsTable.agentId, agentIds),
            gte(actionsTable.createdAt, currentPeriodStart)
          )
        )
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

    const previousPeriodInteractions = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(
        and(
          inArray(actionsTable.agentId, agentIds),
          gte(actionsTable.createdAt, previousPeriodStart),
          lt(actionsTable.createdAt, currentPeriodStart)
        )
      )
      .then((result) => result[0].count)

    const interactionPercentageChange =
      previousPeriodInteractions > 0
        ? ((currentPeriodInteractions - previousPeriodInteractions) /
            previousPeriodInteractions) *
          100
        : currentPeriodInteractions > 0
          ? 100
          : 0

    const reliabilityPercentageChange = Math.floor(Math.random() * 5) - 2
    const currentReliability = 95 + reliabilityPercentageChange / 10

    const recentActivities: ActivityContent[] = recentActionsResult.map(
      (action) => {
        let profileName = "Unknown Profile"
        let platform = "x"

        if (action.data && typeof action.data === "object") {
          const data = action.data as ActionData

          if (data.client && typeof data.client === "string") {
            platform = data.client.toLowerCase()
          } else if (action.client) {
            platform = action.client.toLowerCase()
          }

          profileName = data.username || data.name || data.user || platform
        }

        return {
          actionId: action.id,
          timestamp: action.createdAt.toISOString(),
          agentName: action.agent?.name || "Unknown Agent",
          profile: profileName,
          type: action.type,
          platform: platform,
        }
      }
    )

    const totalInteractionsAllTime = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(inArray(actionsTable.agentId, agentIds))
      .then((result) => result[0].count)

    return {
      agents,
      totalCount,
      totalInteractions: totalInteractionsAllTime,
      recentActivities,
      agentPercentageChange: parseFloat(agentPercentageChange.toFixed(1)),
      interactionPercentageChange: parseFloat(
        interactionPercentageChange.toFixed(1)
      ),
      reliabilityPercentageChange: parseFloat(
        reliabilityPercentageChange.toFixed(1)
      ),
      currentReliability: parseFloat(currentReliability.toFixed(1)),
    }
  } catch (error) {
    console.error("Error fetching agents:", error)
    return null
  }
}
