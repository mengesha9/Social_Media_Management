"use server"

import { AgentHelpers, OverviewHelpers } from "./helpers"
import { AgentTypes, OverviewTypes } from "./types"
/**
 * Get the dashboard metrics
 * @param userId The user ID
 * @returns The dashboard metrics
 */
export const getDashboardMetrics = async (
  userId: string,
  agents: AgentTypes.AgentSchema[]
): Promise<{
  success: boolean
  error?: string
  data: {
    metrics: OverviewTypes.DashboardMetrics
  }
}> => {
  // Create the default metrics
  const defaultMetrics: OverviewTypes.DashboardMetrics = {
    totalAgents: 0,
    agentsRateChange: 0,
    agentsRateChangeStatus: "positive",
    totalInteractions: 0,
    interactionRateChange: 0,
    rateChangeStatus: "positive",
    uptimePercentage: 0,
    uptimeRateChange: 0,
    uptimeRateChangeStatus: "positive",
  }

  // Validate the userId
  if (!userId || !agents) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "User ID and agents are required",
      data: {
        metrics: defaultMetrics,
      },
    }
  }

  try {
    // Get the pending metrics
    let pendingMetrics = defaultMetrics

    // Get the agents and total count
    const result = await AgentHelpers.getAgentsByUser(userId)

    // Validate the result
    if (!result.success || !result.data || !result.data.agents) {
      throw new Error(result.error || "Error getting agents")
    }

    // Get the agents
    const agents = result.data.agents

    // Get the total running agents count
    const totalCount = agents.length

    // Get the period dates
    const periodDates = await OverviewHelpers.calculatePeriodDates()

    // Validate the period dates
    if (
      !periodDates.currentDate ||
      !periodDates.currentPeriodStart ||
      !periodDates.previousPeriodStart ||
      !periodDates.previousPeriodEnd
    ) {
      throw new Error("Error getting period dates")
    }

    // Get the period dates
    const { currentPeriodStart, previousPeriodStart } = periodDates

    // Get the agent IDs
    const agentIds = agents.map((agent) => agent.id)

    // Get the metrics
    const [
      previousPeriodAgentCount,
      currentPeriodInteractions,
      previousPeriodInteractions,
      totalInteractionsAllTime,
      reliabilityMetrics,
    ] = await Promise.all([
      OverviewHelpers.getPreviousPeriodAgentCount(userId, currentPeriodStart),
      OverviewHelpers.getCurrentPeriodInteractions(
        agentIds,
        currentPeriodStart
      ),
      OverviewHelpers.getPreviousPeriodInteractions(
        agentIds,
        previousPeriodStart,
        currentPeriodStart
      ),
      OverviewHelpers.getTotalInteractionsAllTime(agentIds),
      OverviewHelpers.calculateReliabilityMetrics(),
    ])

    // Validate the result
    if (
      !previousPeriodAgentCount.success ||
      !currentPeriodInteractions.success ||
      !previousPeriodInteractions.success ||
      !totalInteractionsAllTime.success ||
      !reliabilityMetrics
    ) {
      throw new Error(
        previousPeriodAgentCount.error ||
          currentPeriodInteractions.error ||
          previousPeriodInteractions.error ||
          totalInteractionsAllTime.error ||
          "Error getting metrics"
      )
    }

    // Get the data
    const { count: previousPeriodAgentCountData } =
      previousPeriodAgentCount.data
    const { count: currentPeriodInteractionsData } =
      currentPeriodInteractions.data
    const { count: previousPeriodInteractionsData } =
      previousPeriodInteractions.data
    const { count: totalInteractionsAllTimeData } =
      totalInteractionsAllTime.data
    const { reliabilityPercentageChange, currentReliability } =
      reliabilityMetrics

    // Calculate percentages once we have the data
    const [agentPercentageChange, interactionPercentageChange] =
      await Promise.all([
        OverviewHelpers.calculateAgentPercentageChange(
          totalCount,
          previousPeriodAgentCountData
        ),
        OverviewHelpers.calculateInteractionPercentageChange(
          currentPeriodInteractionsData,
          previousPeriodInteractionsData
        ),
      ])

    // Ensure we have valid numeric values for all metrics
    const safeAgentChange = Number.isFinite(agentPercentageChange)
      ? agentPercentageChange
      : 0
    const safeInteractionChange = Number.isFinite(interactionPercentageChange)
      ? interactionPercentageChange
      : 0
    const safeReliabilityChange = Number.isFinite(reliabilityPercentageChange)
      ? reliabilityPercentageChange
      : 0
    const safeReliability = Number.isFinite(currentReliability)
      ? currentReliability
      : 95

    // Update the pending metrics
    pendingMetrics = {
      totalAgents: totalCount,
      agentsRateChange: safeAgentChange,
      agentsRateChangeStatus: safeAgentChange >= 0 ? "positive" : "negative",
      totalInteractions: totalInteractionsAllTimeData,
      interactionRateChange: safeInteractionChange,
      rateChangeStatus: safeInteractionChange >= 0 ? "positive" : "negative",
      uptimePercentage: safeReliability,
      uptimeRateChange: safeReliabilityChange,
      uptimeRateChangeStatus:
        safeReliabilityChange >= 0 ? "positive" : "negative",
    }

    // Return the pending metrics
    return { success: true, data: { metrics: pendingMetrics } }
  } catch (error) {
    // Log the error
    console.error("Error getting dashboard metrics: ", error)

    // Return the error
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error getting dashboard metrics",
      data: {
        metrics: defaultMetrics,
      },
    }
  }
}

/**
 * Get the recent activities
 * @param userId The user ID
 * @returns The recent activities
 */
export const getRecentActivities = async (
  userId: string
): Promise<{
  success: boolean
  error?: string
  data: {
    recentActivities: OverviewTypes.RecentActivity[]
  }
}> => {
  // Validate the userId
  if (!userId) {
    // Log the error
    console.error("Missing required parameters")

    // Return the error
    return {
      success: false,
      error: "User ID is required",
      data: { recentActivities: [] },
    }
  }

  try {
    const agents = await AgentHelpers.getAgentsByUser(userId)

    // Validate the agents
    if (!agents || !agents.success || !agents.data || !agents.data.agents) {
      throw new Error(agents.error || "No agents found")
    }

    // Get the agent IDs
    const agentIds = agents.data.agents.map((agent) => agent.id)

    // Get the recent activities
    const recentActivities = await OverviewHelpers.getRecentActivities(
      agentIds,
      8
    )

    // Validate the recent activities
    if (
      !recentActivities ||
      !recentActivities.success ||
      !Array.isArray(recentActivities.data.recentActivities)
    ) {
      throw new Error(
        recentActivities.error || "Error getting recent activities"
      )
    }

    // Validate the recent activities
    if (recentActivities.data.recentActivities.length === 0) {
      return {
        success: true,
        data: { recentActivities: [] },
      }
    }

    // Return the recent activities
    return {
      success: true,
      data: { recentActivities: recentActivities.data.recentActivities },
    }
  } catch (error) {
    // Log the error
    console.error("Error getting recent activities: ", error)

    // Return the error
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error getting recent activities",
      data: {
        recentActivities: [],
      },
    }
  }
}
