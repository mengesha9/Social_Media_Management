import { actionsTable, agentsTable, db } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"
import { desc, eq, inArray, lte, sql } from "drizzle-orm"
import { gte } from "drizzle-orm"
import { and } from "drizzle-orm"
import { AgentActivityFiltersType } from "@/context/analytics-provider"
import { createClient } from "@/lib/supabase/server"
import { startOfDay } from "date-fns"

interface GetAgentActionsProps {
  userId?: string
  agentId?: string
  from?: Date
  to?: Date
  includeLastPeriod?: boolean
}

// used for initial fetch, too lazy to merge these to one function
export async function getAgentActions({
  userId,
  agentId,
  from,
  to,
  includeLastPeriod,
}: GetAgentActionsProps) {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return { data: null, error: "User not found" }
    }

    const userAgentIds = data.agents.map((agent) => agent.id)
    if (agentId) {
      if (!userAgentIds.includes(agentId)) {
        return { data: null, error: "Agent not found" }
      }
    }

    // special case for overview page
    if (
      from !== undefined &&
      to !== undefined &&
      userId !== undefined &&
      agentId === undefined &&
      includeLastPeriod === true
    ) {
      const recentActions = await db.query.actionsTable.findMany({
        where: and(
          inArray(actionsTable.agentId, userAgentIds),
          gte(actionsTable.createdAt, from),
          lte(actionsTable.createdAt, to)
        ),
      })
      // if the current peiod is 0-14 days from now, then the last period is 15-29 days from now
      const lastPeriodFrom = new Date(from.getTime() - 14 * 24 * 60 * 60 * 1000)
      const lastPeriodTo = new Date(to.getTime() - 14 * 24 * 60 * 60 * 1000)
      const lastPeriodActions = await db.query.actionsTable.findMany({
        where: and(
          inArray(actionsTable.agentId, userAgentIds),
          gte(actionsTable.createdAt, lastPeriodFrom),
          lte(actionsTable.createdAt, lastPeriodTo)
        ),
      })
      if (!recentActions || !lastPeriodActions) {
        return { data: null, error: "No agent actions found" }
      }
      return {
        data: { thisPeriod: recentActions, lastPeriod: lastPeriodActions },
        error: null,
      }
    }
    return { data: null, error: "Invalid request" }
  } catch (error) {
    return { data: null, error: "Error fetching agent actions" }
  }
}

// ported over
const defaultFilters: AgentActivityFiltersType = {
  status: ["approved", "rejected", "pending", "scheduled"],
  startDate: undefined,
  endDate: undefined,
}

export async function getAgentActionsWithFilters(
  agentId: string,
  filters: AgentActivityFiltersType = defaultFilters,
  page: number = 1
) {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error) {
    console.error("Error fetching user", error)
    return null
  }
  if (!data.user) {
    console.error("User not found")
    return null
  }

  try {
    const whereConditions = [eq(actionsTable.agentId, agentId)]

    // Add type filter
    if (filters.status.length > 0) {
      whereConditions.push(inArray(actionsTable.status, filters.status))
    }

    // Add status filter
    if (filters.startDate && filters.endDate) {
      const startDate = new Date(filters.startDate)
      startDate.setHours(0, 0, 0, 0)
      const endOfDay = new Date(filters.endDate)
      endOfDay.setHours(23, 59, 59, 999)
      whereConditions.push(
        sql`${actionsTable.createdAt} >= ${startDate.toISOString()} AND ${actionsTable.createdAt} <= ${endOfDay.toISOString()}`
      )
    } else {
      // add date range filter
      if (filters.startDate) {
        const startDate = new Date(filters.startDate)
        startDate.setHours(0, 0, 0, 0)
        whereConditions.push(
          sql`${actionsTable.createdAt} >= ${startDate.toISOString()}`
        )
      }
      if (filters.endDate) {
        const endOfDay = new Date(filters.endDate)
        endOfDay.setHours(23, 59, 59, 999)
        whereConditions.push(
          sql`${actionsTable.createdAt} <= ${endOfDay.toISOString()}`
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
      console.error("Agent not found or user does not match")
      return null
    }
    return actions
  } catch (error) {
    console.error("Error fetching agent actions", error)
    return null
  }
}
