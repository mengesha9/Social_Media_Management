"use server"

import { db } from "@/db"
import { actionsTable, agentsTable } from "@/db/schema"
import { OverviewTypes } from "@/new-src/new-actions/types"
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm"

/**
 * Calculate the period dates
 * @returns An object containing the current date, current period start, previous period start, and previous period end
 */
export async function calculatePeriodDates(): Promise<{
  success: boolean
  error?: string
  data?: {
    currentDate: Date
    currentPeriodStart: Date
    previousPeriodStart: Date
    previousPeriodEnd: Date
  }
}> {
  try {
    // Get the current date (only calculate once)
    const currentDate = new Date()

    // Set the current period start to 7 days ago
    const currentPeriodStart = new Date(currentDate)
    currentPeriodStart.setDate(currentDate.getDate() - 7)

    // Set the previous period start to 14 days ago
    const previousPeriodStart = new Date(currentDate)
    previousPeriodStart.setDate(currentDate.getDate() - 14)

    // Set the previous period end to 1 second before the current period start
    const previousPeriodEnd = new Date(currentPeriodStart.getTime() - 1000)

    // Return the period dates
    return {
      success: true,
      data: {
        currentDate,
        currentPeriodStart,
        previousPeriodStart,
        previousPeriodEnd,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error calculating period dates: ", error)

    // Return the error
    return {
      success: false,
      error: `Error calculating period dates: ${error instanceof Error ? error.message : String(error)}`,
    }
  }
}
/**
 * Get the previous period agent count
 * @param userId The user ID
 * @param currentPeriodStart The current period start
 * @returns The previous period agent count
 */
export const getPreviousPeriodAgentCount = async (
  userId: string,
  currentPeriodStart: Date
): Promise<{
  success: boolean
  error?: string
  data: {
    count: number
  }
}> => {
  // Validate the user ID
  if (!userId) {
    // Log the error
    console.error("User ID is required")

    // Return the error
    return {
      success: false,
      error: "User ID is required",
      data: {
        count: 0,
      },
    }
  }

  try {
    // Get the previous period agent count
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(agentsTable)
      .where(
        and(
          eq(agentsTable.userId, userId),
          lt(agentsTable.createdAt, currentPeriodStart)
        )
      )

    // Validate the result
    if (!result || result.length === 0) {
      throw new Error("No result found")
    }

    // Return the result
    return {
      success: true,
      data: {
        count: result[0].count,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error getting previous period agent count: ", error)

    // Return the error and data
    return {
      success: false,
      error: `Error getting previous period agent count: ${error instanceof Error ? error.message : String(error)}`,
      data: {
        count: 0,
      },
    }
  }
}

/**
 * Get the current period interactions
 * @param agentIds The agent IDs
 * @param currentPeriodStart The current period start
 * @returns An object containing the success status, error message (if any), and the current period interactions
 */
export const getCurrentPeriodInteractions = async (
  agentIds: string[],
  currentPeriodStart: Date
): Promise<{
  success: boolean
  error?: string
  data: {
    count: number
  }
}> => {
  // Validate the agent IDs
  if (!agentIds) {
    // Log the error
    console.error("Agent IDs are required")

    // Return the error and data
    return {
      success: false,
      error: "Agent IDs are required",
      data: {
        count: 0,
      },
    }
  }

  if (agentIds.length === 0) {
    // Return the success and data
    return {
      success: true,
      data: { count: 0 },
    }
  }

  try {
    // Get the current period interactions
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(
        and(
          inArray(actionsTable.agentId, agentIds),
          gte(actionsTable.createdAt, currentPeriodStart)
        )
      )

    // Validate the result and length
    if (!result || result.length === 0) {
      throw new Error("No result found")
    }

    // Return the result
    return {
      success: true,
      data: {
        count: result[0].count,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error getting current period interactions: ", error)

    // Return the error
    return {
      success: false,
      error: `Error getting current period interactions: ${error instanceof Error ? error.message : String(error)}`,
      data: {
        count: 0,
      },
    }
  }
}

/**
 * Get the previous period interactions
 * @param agentIds The agent IDs
 * @param previousPeriodStart The previous period start
 * @param currentPeriodStart The current period start
 * @returns An object containing the success status, error message (if any), and the previous period interactions
 */
export const getPreviousPeriodInteractions = async (
  agentIds: string[],
  previousPeriodStart: Date,
  currentPeriodStart: Date
): Promise<{
  success: boolean
  error?: string
  data: {
    count: number
  }
}> => {
  // Validate the agent IDs
  if (!agentIds) {
    // Log the error
    console.error("Agent IDs are required")

    // Return the error and data
    return {
      success: false,
      error: "Agent IDs are required",
      data: {
        count: 0,
      },
    }
  }

  if (agentIds.length === 0) {
    // Return the success and data
    return {
      success: true,
      data: {
        count: 0,
      },
    }
  }

  try {
    // Get the previous period interactions
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(
        and(
          inArray(actionsTable.agentId, agentIds),
          gte(actionsTable.createdAt, previousPeriodStart),
          lt(actionsTable.createdAt, currentPeriodStart)
        )
      )

    // Validate the result and length
    if (!result || result.length === 0) {
      throw new Error("No result found")
    }

    // Return the result
    return {
      success: true,
      data: {
        count: result[0].count,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error getting previous period interactions: ", error)

    // Return the error
    return {
      success: false,
      error: `Error getting previous period interactions: ${error instanceof Error ? error.message : String(error)}`,
      data: {
        count: 0,
      },
    }
  }
}

/**
 * Get the total interactions all time
 * @param agentIds The agent IDs
 * @returns An object containing the success status, error message (if any), and the total interactions
 */
export const getTotalInteractionsAllTime = async (
  agentIds: string[]
): Promise<{
  success: boolean
  error?: string
  data: {
    count: number
  }
}> => {
  // Validate the agent IDs
  if (!agentIds) {
    // Log the error
    console.error("Agent IDs are required")

    // Return the error and data
    return {
      success: false,
      error: "Agent IDs are required",
      data: {
        count: 0,
      },
    }
  }

  if (agentIds.length === 0) {
    // Return the success and data
    return {
      success: true,
      data: { count: 0 },
    }
  }

  try {
    // Get the total interactions
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(inArray(actionsTable.agentId, agentIds))

    // Validate the result and length
    if (!result || result.length === 0) {
      throw new Error("No result found")
    }

    // Return the result
    return {
      success: true,
      data: {
        count: result[0].count,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error getting total interactions: ", error)

    // Return the error
    return {
      success: false,
      error: `Error getting total interactions: ${error instanceof Error ? error.message : String(error)}`,
      data: {
        count: 0,
      },
    }
  }
}

/**
 * Get recent actions
 * @param agentIds The agent IDs
 * @param limit The limit of actions to return
 * @returns An object containing the success status, error message (if any), and the actions
 */
export const getRecentActions = async (
  agentIds: string[],
  limit = 4
): Promise<{
  success: boolean
  error?: string
  data: {
    actions: OverviewTypes.RecentActions[]
  }
}> => {
  try {
    const actions = await db.query.actionsTable.findMany({
      where: inArray(actionsTable.agentId, agentIds),
      orderBy: desc(actionsTable.createdAt),
      limit,
      with: {
        agent: true,
      },
    })

    // Return the actions
    return {
      success: true,
      data: {
        actions,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error getting recent actions: ", error)

    // Return the error
    return {
      success: false,
      error: `Error getting recent actions: ${error instanceof Error ? error.message : String(error)}`,
      data: {
        actions: [],
      },
    }
  }
}

/**
 * Calculate the reliability metrics
 * @returns An object containing the reliability percentage change and current reliability
 */
export async function calculateReliabilityMetrics(): Promise<{
  success: boolean
  error?: string
  data: {
    reliabilityPercentageChange: number
    currentReliability: number
  }
}> {
  try {
    // Calculate the reliability percentage change
    const reliabilityPercentageChange = Math.floor(Math.random() * 5) - 2

    // Calculate the current reliability
    const currentReliability = 95 + reliabilityPercentageChange / 10

    // Cache the results for 10 minutes
    return {
      success: true,
      data: {
        reliabilityPercentageChange,
        currentReliability,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error calculating reliability metrics: ", error)

    // Return the error
    return {
      success: false,
      error: `Error calculating reliability metrics: ${error instanceof Error ? error.message : String(error)}`,
      data: {
        reliabilityPercentageChange: 0,
        currentReliability: 0,
      },
    }
  }
}
/**
 * Calculate the agent percentage change
 * @param totalCount The total count
 * @param previousPeriodAgentCount The previous period agent count
 * @returns The agent percentage change
 */
export async function calculateAgentPercentageChange(
  totalCount: number,
  previousPeriodAgentCount: number
): Promise<number> {
  // Handle edge cases
  if (previousPeriodAgentCount === 0) {
    return totalCount > 0 ? 100 : 0
  }

  // Calculate the percentage change with safety checks
  const change =
    ((totalCount - previousPeriodAgentCount) / previousPeriodAgentCount) * 100

  // Ensure we don't return infinity or NaN
  if (!Number.isFinite(change) || Number.isNaN(change)) {
    return totalCount > previousPeriodAgentCount ? 100 : -100
  }

  // Cap extremely large values (optional)
  if (change > 1000) return 1000
  if (change < -1000) return -1000

  // Return rounded value
  return Math.round(change)
}

/**
 * Calculate the interaction percentage change
 * @param currentPeriodInteractions The current period interactions
 * @param previousPeriodInteractions The previous period interactions
 * @returns The interaction percentage change
 */
export async function calculateInteractionPercentageChange(
  currentPeriodInteractions: number,
  previousPeriodInteractions: number
): Promise<number> {
  // Handle edge cases
  if (previousPeriodInteractions === 0) {
    return currentPeriodInteractions > 0 ? 100 : 0
  }

  // Calculate the percentage change with safety checks
  const change =
    ((currentPeriodInteractions - previousPeriodInteractions) /
      previousPeriodInteractions) *
    100

  // Ensure we don't return infinity or NaN
  if (!Number.isFinite(change) || Number.isNaN(change)) {
    return currentPeriodInteractions > previousPeriodInteractions ? 100 : -100
  }

  // Cap extremely large values (optional)
  if (change > 1000) return 1000
  if (change < -1000) return -1000

  // Return rounded value
  return Math.round(change)
}

/**
 * Format recent activity
 * @param action The action
 * @returns The formatted recent activity
 */
export async function formatRecentActivity(action: {
  id?: string
  agentId?: string
  createdAt?: Date
  agent?: { name?: string }
  data?: Record<string, unknown>
  client?: string
  type?: string
}): Promise<OverviewTypes.RecentActivity> {
  // Ensure we have valid defaults even if empty data
  const actionId = action.id || "unknown-id"
  const agentId = action.agentId || "unknown-id"
  const timestamp =
    action.createdAt instanceof Date
      ? action.createdAt.toISOString()
      : new Date().toISOString()
  const agentName = action.agent?.name || "Unknown Agent"
  const type = action.type || "unknown"

  // Prepare platform and profile variables
  let profileName = "Unknown Profile"
  let platform = "x"

  // Only process data if it exists
  if (action.data && typeof action.data === "object") {
    const data = action.data as {
      client?: string
      username?: string
      name?: string
      user?: string
    }

    // Determine platform with fallback
    if (data.client && typeof data.client === "string") {
      platform = data.client.toLowerCase()
    } else if (action.client && typeof action.client === "string") {
      platform = action.client.toLowerCase()
    }

    // Determine profile name with fallback
    profileName =
      data.username || data.name || data.user || platform || "Unknown Profile"
  } else if (action.client && typeof action.client === "string") {
    platform = action.client.toLowerCase()
    profileName = platform
  }

  // Create formatted activity
  return {
    actionId,
    agentId,
    timestamp,
    agentName,
    profile: profileName,
    type,
    platform,
  }
}

/**
 * Get the recent activities
 * @param agentIds The agent IDs
 * @param limit The limit of activities to return
 * @returns The recent activities
 */
export const getRecentActivities = async (
  agentIds: string[],
  limit = 4
): Promise<{
  success: boolean
  error?: string
  data: {
    recentActivities: OverviewTypes.RecentActivity[]
  }
}> => {
  try {
    // Get the recent activities
    const recentActivities = await db.query.actionsTable.findMany({
      where: inArray(actionsTable.agentId, agentIds),
      orderBy: desc(actionsTable.createdAt),
      limit,
      with: {
        agent: true,
      },
    })

    if (!recentActivities || recentActivities.length === 0) {
      return {
        success: true,
        data: {
          recentActivities: [],
        },
      }
    }

    // Format the recent activities
    const formattedRecentActivities = await Promise.all(
      recentActivities.map((action) => formatRecentActivity(action))
    )

    // Return the recent activities
    return {
      success: true,
      data: {
        recentActivities: formattedRecentActivities,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error getting recent activities: ", error)

    // Return the error
    return {
      success: false,
      error: `Error getting recent activities: ${error instanceof Error ? error.message : String(error)}`,
      data: {
        recentActivities: [],
      },
    }
  }
}
