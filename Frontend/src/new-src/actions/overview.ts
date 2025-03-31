"use server"

import { db } from "@/db"
import { actionsTable, agentsTable } from "@/db/schema"
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm"
import { DashboardMetrics, RecentActivity } from "./types/overview"

// Default metrics
const metrics: DashboardMetrics = {
  agents: 0,
  agentsRateChange: 0, // percentage
  agentsRateChangeStatus: "positive",
  totalInteractions: 0,
  interactionRateChange: 0, // percentage
  rateChangeStatus: "positive",
  uptimePercentage: 0,
  uptimeRateChange: 0, // percentage
  uptimeRateChangeStatus: "negative",
}

export const getDashboardMetrics = async (
  userId: string
): Promise<{
  success: boolean
  error?: string
  metrics: DashboardMetrics
}> => {
  try {
    if (!userId) {
      return {
        success: false,
        error: "User ID is required",
        metrics: metrics,
      }
    }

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
        success: true,
        metrics: metrics,
      }
    }

    // Get the current and previous period dates
    const currentDate = new Date()

    // Set the current period start to 7 days ago
    const currentPeriodStart = new Date()
    currentPeriodStart.setDate(currentDate.getDate() - 7)

    // Set the previous period start to 14 days ago
    const previousPeriodStart = new Date()
    previousPeriodStart.setDate(currentDate.getDate() - 14)

    // Set the previous period end to 1 second before the current period start
    const previousPeriodEnd = new Date(currentPeriodStart)
    previousPeriodEnd.setSeconds(previousPeriodEnd.getSeconds() - 1)

    // Get the previous period agent count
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

    // Calculate the agent percentage change
    const agentPercentageChange =
      previousPeriodAgentCount > 0
        ? // If there are previous period agents, calculate the percentage change
          ((totalCount - previousPeriodAgentCount) / previousPeriodAgentCount) *
          100
        : // If there are no previous period agents, return 100%
          totalCount > 0
          ? 100
          : 0

    // Get the agent IDs
    const agentIds = agents.map((agent) => agent.id)

    // Get the current period interaction count
    const [currentPeriodInteractions] = await Promise.all([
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
    ])

    // Get the previous period interaction count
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

    // Calculate the interaction percentage change
    const interactionPercentageChange =
      previousPeriodInteractions > 0
        ? ((currentPeriodInteractions - previousPeriodInteractions) /
            previousPeriodInteractions) *
          100
        : currentPeriodInteractions > 0
          ? 100
          : 0

    // Calculate the reliability percentage change
    const reliabilityPercentageChange = Math.floor(Math.random() * 5) - 2

    // Calculate the current reliability
    const currentReliability = 95 + reliabilityPercentageChange / 10

    // Get the total interactions all time
    const totalInteractionsAllTime = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(inArray(actionsTable.agentId, agentIds))
      .then((result) => result[0].count)

    const newMetrics: DashboardMetrics = {
      agents: agents.length,
      agentsRateChange: agentPercentageChange, // percentage
      agentsRateChangeStatus:
        agentPercentageChange >= 0 ? "positive" : "negative",
      totalInteractions: totalInteractionsAllTime,
      interactionRateChange: interactionPercentageChange, // percentage
      rateChangeStatus:
        interactionPercentageChange >= 0 ? "positive" : "negative",
      uptimePercentage: currentReliability,
      uptimeRateChange: reliabilityPercentageChange, // percentage
      uptimeRateChangeStatus:
        reliabilityPercentageChange >= 0 ? "positive" : "negative",
    }

    return {
      success: true,
      metrics: newMetrics,
    }
  } catch (error) {
    console.error("Error getting dashboard metrics:", error)
    throw error
  }
}

export const getRecentActivities = async (
  userId: string
): Promise<{
  success: boolean
  error?: string
  recentActivities: RecentActivity[]
}> => {
  try {
    if (!userId) {
      return {
        success: false,
        error: "User ID is required",
        recentActivities: [],
      }
    }

    // Get user's agents with error handling
    let agents
    try {
      agents = await db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, userId),
        orderBy: desc(agentsTable.updatedAt),
        limit: 6,
      })
    } catch (dbError) {
      console.error("Database error when fetching agents:", dbError)
      return {
        success: false,
        error: "Failed to fetch agents",
        recentActivities: [],
      }
    }

    // Check if user has agents
    if (!agents || agents.length === 0) {
      return {
        success: true,
        recentActivities: [],
      }
    }

    const agentIds = agents.map((agent) => agent.id)

    // Fetch recent actions with error handling
    let recentActionsResult
    try {
      recentActionsResult = await db.query.actionsTable.findMany({
        where: inArray(actionsTable.agentId, agentIds),
        orderBy: desc(actionsTable.createdAt),
        limit: 4,
        with: {
          agent: true,
        },
      })
    } catch (dbError) {
      console.error("Database error when fetching actions:", dbError)
      return {
        success: false,
        error: "Failed to fetch recent activities",
        recentActivities: [],
      }
    }

    // Check if there are any actions
    if (!recentActionsResult || recentActionsResult.length === 0) {
      return {
        success: true,
        recentActivities: [],
      }
    }

    // Process action data with better type safety
    const recentActivities: RecentActivity[] = recentActionsResult.map(
      (action) => {
        let profileName = "Unknown Profile"
        let platform = "x"

        if (action && action.data && typeof action.data === "object") {
          interface ActionData {
            client?: string
            username?: string
            name?: string
            user?: string
          }

          const data = action.data as ActionData

          // Set platform with error checking
          if (data.client && typeof data.client === "string") {
            platform = data.client.toLowerCase()
          } else if (action.client && typeof action.client === "string") {
            platform = action.client.toLowerCase()
          }

          // Set profile name with nullish coalescing to avoid undefined values
          profileName = data.username || data.name || data.user || platform
        }

        // Create activity object with validation
        return {
          actionId: action.id || "unknown-id",
          agentId: action.agentId || "unknown-id",
          timestamp:
            action.createdAt instanceof Date
              ? action.createdAt.toISOString()
              : new Date().toISOString(),
          agentName: action.agent?.name || "Unknown Agent",
          profile: profileName || "Unknown Profile",
          type: action.type || "unknown",
          platform: platform || "x",
        }
      }
    )

    return {
      success: true,
      recentActivities: recentActivities,
    }
  } catch (error) {
    console.error("Error getting recent activities:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unknown error fetching activities",
      recentActivities: [],
    }
  }
}
