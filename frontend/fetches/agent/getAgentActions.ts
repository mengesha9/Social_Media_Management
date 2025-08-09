import {
  AgentActionFilters,
  SortType,
} from "@/features/NEW_analytics/analytics-provider"
import { createClient } from "@/lib/supabase/server"
import {
  actionsTable,
  db,
  agentsTable,
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  or,
  type InferSelectModel,
} from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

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
    const { data, error } = await getUserInfo({ withAgents: true })
    if (error || !data) {
      return { data: null, error: "User not found" }
    }

    const userAgentIds = data.agents.map((agent: InferSelectModel<typeof agentsTable>) => agent.id)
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
      includeLastPeriod === true
    ) {
      // Fetch recent actions within the date range
      const recentActions = await db.query.actionsTable.findMany({
        where: and(
          inArray(actionsTable.agentId, userAgentIds),
          gte(actionsTable.createdAt, from),
          lte(actionsTable.createdAt, to)
        ),
        orderBy: desc(actionsTable.createdAt),
      })
      // if the current period is 0-14 days from now, then the last period is 15-29 days from now
      const lastPeriodFrom = new Date(from.getTime() - 14 * 24 * 60 * 60 * 1000)
      const lastPeriodTo = new Date(to.getTime() - 14 * 24 * 60 * 60 * 1000)
      
      const lastPeriodActions = await db.query.actionsTable.findMany({
        where: and(
          inArray(actionsTable.agentId, userAgentIds),
          gte(actionsTable.createdAt, lastPeriodFrom),
          lte(actionsTable.createdAt, lastPeriodTo)
        ),
        orderBy: desc(actionsTable.createdAt),
      })
      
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
const defaultFilters: AgentActionFilters = {
  actionType: ["post", "reply", "like", "repost", "quote"],
  approvalState: ["approved", "rejected", "pending", "scheduled"],
  startDate: undefined,
  endDate: undefined,
}

const defaultSort: SortType = {
  currentSortingRule: "createdAt",
  createdAt: "desc",
  updatedAt: "desc",
  postAt: "desc",
}

export async function getAgentActionsWithFilters(
  agentId: string,
  type: "All" | "Posts" | "Replies" | "Interactions",
  filters: AgentActionFilters = defaultFilters,
  page: number = 1,
  sort: SortType = defaultSort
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

    // Add status filter
    if (filters.approvalState.length > 0) {
      whereConditions.push(inArray(actionsTable.status, filters.approvalState))
    }

    // Add date range filter
    if (filters.startDate && filters.endDate) {
      const startDate = new Date(filters.startDate)
      startDate.setUTCHours(0, 0, 0, 0)
      const endOfDay = new Date(filters.endDate)
      endOfDay.setUTCHours(23, 59, 59, 999)
      const dateRangeCondition = and(
        gte(actionsTable.createdAt, startDate),
        lte(actionsTable.createdAt, endOfDay)
      )
      if (dateRangeCondition) {
        whereConditions.push(dateRangeCondition)
      }
    } else {
      // add date range filter
      if (filters.startDate) {
        const startDate = new Date(filters.startDate)
        startDate.setHours(0, 0, 0, 0)
        whereConditions.push(gte(actionsTable.createdAt, startDate))
      }
      if (filters.endDate) {
        const endOfDay = new Date(filters.endDate)

        whereConditions.push(lte(actionsTable.createdAt, endOfDay))
      }
    }
    let sortRule
    if (sort[sort.currentSortingRule] === "asc") {
      sortRule = asc(actionsTable[sort.currentSortingRule])
    } else {
      sortRule = desc(actionsTable[sort.currentSortingRule])
    }

    // fetch for all types
    const [
      agent,
      actionsAll,
      actionsPosts,
      actionsReplies,
      actionsInteractions,
    ] = await Promise.all([
      db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      }),
      db.query.actionsTable.findMany({
        where: and(...whereConditions),
        limit: 50,
        offset: (page - 1) * 50,
        orderBy: sortRule,
      }),
      db.query.actionsTable.findMany({
        where: and(...whereConditions, eq(actionsTable.type, "post")),
        limit: 50,
        offset: (page - 1) * 50,
        orderBy: sortRule,
      }),
      db.query.actionsTable.findMany({
        where: and(...whereConditions, eq(actionsTable.type, "reply")),
        limit: 50,
        offset: (page - 1) * 50,
        orderBy: sortRule,
      }),
      db.query.actionsTable.findMany({
        where: and(
          ...whereConditions,
          or(eq(actionsTable.type, "like"), eq(actionsTable.type, "repost"))
        ),
        limit: 50,
        offset: (page - 1) * 50,
        orderBy: sortRule,
      }),
    ])

    if (!agent || agent.userId !== data.user.id) {
      console.error("Agent not found or user does not match")
      return null
    }
    return {
      All: actionsAll,
      Posts: actionsPosts,
      Replies: actionsReplies,
      Interactions: actionsInteractions,
    }
  } catch (error) {
    console.error("Error fetching agent actions", error)
    return null
  }
}
