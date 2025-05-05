import { actionsTable, agentsTable, db } from "@squib/db"
import { desc, eq, gte, inArray, lte, or, sql } from "drizzle-orm"
import { and } from "drizzle-orm"
import { AgentActivityFiltersType } from "@/context/analytics-provider"
import { createClient } from "@/lib/supabase/server"

// ported over
const defaultFilters: AgentActivityFiltersType = {
  status: ["approved", "rejected", "pending", "scheduled"],
  startDate: undefined,
  endDate: undefined,
}

export async function getAgentActionsWithFilters(
  agentId: string,
  type: "All" | "Posts" | "Replies" | "Interactions",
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

    // Add status filter
    if (filters.status.length > 0) {
      whereConditions.push(inArray(actionsTable.status, filters.status))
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
        orderBy: desc(actionsTable.createdAt),
      }),
      db.query.actionsTable.findMany({
        where: and(...whereConditions, eq(actionsTable.type, "post")),
        limit: 50,
        offset: (page - 1) * 50,
        orderBy: desc(actionsTable.createdAt),
      }),
      db.query.actionsTable.findMany({
        where: and(...whereConditions, eq(actionsTable.type, "reply")),
        limit: 50,
        offset: (page - 1) * 50,
        orderBy: desc(actionsTable.createdAt),
      }),
      db.query.actionsTable.findMany({
        where: and(
          ...whereConditions,
          or(eq(actionsTable.type, "like"), eq(actionsTable.type, "repost"))
        ),
        limit: 50,
        offset: (page - 1) * 50,
        orderBy: desc(actionsTable.createdAt),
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
