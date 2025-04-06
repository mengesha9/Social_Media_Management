import { db } from "@/db"
import { getUserInfo } from "../user/getUserInfo"
import { inArray, lte } from "drizzle-orm"
import { gte } from "drizzle-orm"
import { and } from "drizzle-orm"
import { actionsTable } from "@/db/schema"

interface GetAgentActionsProps {
  userId?: string
  agentId?: string
  from?: Date
  to?: Date
  includeLastPeriod?: boolean
}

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
