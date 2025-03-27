import { db } from "@/db"
import { actionsTable, agentsTable } from "@/db/schema"
import { AgentActivityFiltersType } from "@/hooks/use-agent-analytics"
import { createClient } from "@/lib/utils/supabase/server"
import { desc, eq, inArray, and, sql } from "drizzle-orm"
import { startOfDay } from "date-fns"

const defaultFilters: AgentActivityFiltersType = {
  actionType: ["like", "reply", "post", "repost"],
  approvedStates: ["approved", "rejected", "pending"],
  dateRange: {
    from: undefined,
    to: undefined,
  },
}
export async function getAgentActions(
  agentId: string,
  filters: AgentActivityFiltersType = defaultFilters,
  page: number = 1
) {
  await new Promise((resolve) => setTimeout(resolve, 2000))
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error) {
    console.error("Error getting user", error)
    return null
  }
  if (!data.user) {
    console.error("No user found")
    return null
  }

  try {
    const whereConditions = [eq(actionsTable.agentId, agentId)]

    // Add type filter
    if (filters.actionType.length > 0) {
      whereConditions.push(inArray(actionsTable.type, filters.actionType))
    }

    // Add status filter
    if (filters.approvedStates.length > 0) {
      whereConditions.push(inArray(actionsTable.status, filters.approvedStates))
    }

    // Add date range filter
    if (filters.dateRange.from && filters.dateRange.to) {
      const startDate = new Date(filters.dateRange.from)
      const endDate = new Date(filters.dateRange.to)
      if (startDate.getTime() === endDate.getTime()) {
        // Filter for specific day
        const startDay = startOfDay(startDate)
        const endDay = new Date(startDay)
        endDay.setHours(23, 59, 59, 999)
        whereConditions.push(
          sql`${actionsTable.createdAt} >= ${startDay.toISOString()} AND ${actionsTable.createdAt} <= ${endDay.toISOString()}`
        )
      } else {
        // Filter for date range
        const endDay = new Date(endDate)
        endDay.setHours(23, 59, 59, 999)
        whereConditions.push(
          sql`${actionsTable.createdAt} >= ${startDate.toISOString()} AND ${actionsTable.createdAt} <= ${endDay.toISOString()}`
        )
      }
    }

    const [agent, actions] = await Promise.all([
      db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      }),
      db.query.actionsTable.findMany({
        where: and(...whereConditions),
        limit: 100,
        offset: (page - 1) * 100,
        orderBy: desc(actionsTable.createdAt),
      }),
    ])

    if (!agent || agent.userId !== data.user.id) {
      console.error("Agent not found or unauthorized")
      return null
    }
    return actions
  } catch (error) {
    console.error("Error getting agent actions", error)
    return null
  }
}
