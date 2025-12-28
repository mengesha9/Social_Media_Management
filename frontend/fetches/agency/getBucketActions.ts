"use server"

import { actionsTable, agentsTable, and, db, eq, gte, lte, or } from "@squib/db"
import { addDays, endOfDay, startOfDay } from "date-fns"
import { getUserInfo } from "../user/getUserInfo"

export async function getBucketActions(
  bucketId: string,
  from: Date,
  to: Date,
  includeLastPeriod = false,
) {
  try {
    const { data: user, error } = await getUserInfo({ withAgencyRole: true })
    if (error || !user) {
      return { data: null, error: "User not found" }
    }

    const bucketAgents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.agencyBucketId, bucketId),
      columns: {
        id: true,
      },
    })

    if (bucketAgents.length === 0) {
      return {
        data: includeLastPeriod ? { thisPeriod: [], lastPeriod: [] } : { thisPeriod: [] },
        error: null,
      }
    }

    const agentIds = bucketAgents.map((agent) => agent.id)

    const thisPeriodActions = await db.query.actionsTable.findMany({
      where: and(
        or(...agentIds.map((agentId) => eq(actionsTable.agentId, agentId))),
        gte(actionsTable.createdAt, startOfDay(from)),
        lte(actionsTable.createdAt, endOfDay(to)),
      ),
      orderBy: (actions, { desc }) => [desc(actions.createdAt)],
      limit: 100,
    })

    let lastPeriodActions: typeof thisPeriodActions = []
    if (includeLastPeriod) {
      const periodLength = to.getTime() - from.getTime()
      const lastPeriodStart = new Date(from.getTime() - periodLength)
      const lastPeriodEnd = from

      lastPeriodActions = await db.query.actionsTable.findMany({
        where: and(
          or(...agentIds.map((agentId) => eq(actionsTable.agentId, agentId))),
          gte(actionsTable.createdAt, startOfDay(lastPeriodStart)),
          lte(actionsTable.createdAt, endOfDay(lastPeriodEnd)),
        ),
        orderBy: (actions, { desc }) => [desc(actions.createdAt)],
        limit: 100,
      })
    }

    return {
      data: includeLastPeriod
        ? { thisPeriod: thisPeriodActions, lastPeriod: lastPeriodActions }
        : { thisPeriod: thisPeriodActions },
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to fetch bucket actions",
    }
  }
}

export async function getBucketScheduledActions(bucketId: string, startDate: Date, endDate?: Date) {
  try {
    const finalEndDate = endDate || addDays(startDate, 30)

    const bucketAgents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.agencyBucketId, bucketId),
      columns: {
        id: true,
      },
    })

    if (bucketAgents.length === 0) {
      return { data: [], error: null }
    }

    const agentIds = bucketAgents.map((agent) => agent.id)

    const scheduledActions = await db.query.actionsTable.findMany({
      where: and(
        or(...agentIds.map((agentId) => eq(actionsTable.agentId, agentId))),
        eq(actionsTable.status, "scheduled"),
        gte(actionsTable.postAt, startOfDay(startDate)),
        lte(actionsTable.postAt, endOfDay(finalEndDate)),
      ),
      orderBy: (actions, { asc }) => [asc(actions.postAt)],
    })

    return { data: scheduledActions, error: null }
  } catch (error) {
    return { data: null, error: "Failed to fetch scheduled actions" }
  }
}
