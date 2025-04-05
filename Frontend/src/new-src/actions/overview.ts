"use server"

// Actions
import { AgentHelpers, OverviewHelpers } from "@/new-src/actions/helpers"

// Types
import { AgentTypes, OverviewTypes } from "@/new-src/actions/types"

/**
 * Configuration options for dashboard metrics retrieval
 * @interface GetDashboardMetricsOptions
 * @property {string} userId - User's unique identifier
 * @property {AgentTypes.AgentSchema[]} [defaultAgents] - Optional pre-fetched agent data
 */
interface GetDashboardMetricsOptions {
  userId: string
  defaultAgents?: AgentTypes.AgentSchema[]
}

/**
 * Response structure for dashboard metrics
 * @interface GetDashboardMetricsResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message if operation failed
 * @property {object} data - Metrics data container
 * @property {OverviewTypes.DashboardMetrics} data.metrics - Dashboard performance metrics
 */
interface GetDashboardMetricsResponse {
  success: boolean
  error?: string
  data: {
    metrics: OverviewTypes.DashboardMetrics
  }
}

/**
 * Retrieves and calculates dashboard performance metrics for a user
 * Includes agent counts, interaction statistics, and reliability measurements
 * 
 * @param {GetDashboardMetricsOptions} options - User context and optional cached data
 * @returns {Promise<GetDashboardMetricsResponse>} Dashboard metrics with success status
 */
export const getDashboardMetrics = async ({
  userId,
  defaultAgents,
}: GetDashboardMetricsOptions): Promise<GetDashboardMetricsResponse> => {
  // Initialize default metrics structure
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

  // Validate required user ID
  if (!userId) {
    console.error("Missing required user ID for metrics")
    return {
      success: false,
      error: "User ID is required",
      data: {
        metrics: defaultMetrics,
      },
    }
  }

  try {
    // Get agents (use provided or fetch from database)
    const agents = defaultAgents
      ? { success: true, data: { agents: defaultAgents } }
      : await AgentHelpers.getAgentsByUser(userId)

    if (!agents.success || !agents.data) {
      throw new Error(agents.error || "No agents found")
    }

    // Initialize working metrics
    let pendingMetrics = { ...defaultMetrics }

    // Get total agent count
    const totalCount = agents.data.agents.length

    // Return early if no agents exist
    if (totalCount === 0) {
      return { success: true, data: { metrics: pendingMetrics } }
    }

    // Get time periods for comparative metrics
    const periodDatesResponse = await OverviewHelpers.calculatePeriodDates()

    if (!periodDatesResponse.success || !periodDatesResponse.data) {
      throw new Error(periodDatesResponse.error || "Error getting period dates")
    }

    const { currentPeriodStart, previousPeriodStart } = periodDatesResponse.data

    // Extract agent IDs for queries
    const agentIds = agents.data.agents.map((agent) => agent.id)

    // Fetch all metrics in parallel for performance
    const [
      previousPeriodAgentCount,
      currentPeriodInteractions,
      previousPeriodInteractions,
      totalInteractionsAllTime,
      reliabilityMetrics,
    ] = await Promise.all([
      OverviewHelpers.getPreviousPeriodAgentCount(userId, currentPeriodStart),
      OverviewHelpers.getCurrentPeriodInteractions(agentIds, currentPeriodStart),
      OverviewHelpers.getPreviousPeriodInteractions(
        agentIds,
        previousPeriodStart,
        currentPeriodStart
      ),
      OverviewHelpers.getTotalInteractionsAllTime(agentIds),
      OverviewHelpers.calculateReliabilityMetrics(),
    ])

    // Validate all response data
    if (
      !previousPeriodAgentCount.success ||
      !currentPeriodInteractions.success ||
      !previousPeriodInteractions.success ||
      !totalInteractionsAllTime.success ||
      !reliabilityMetrics.success
    ) {
      // Combine error messages for better debugging
      const errorMessages = [
        previousPeriodAgentCount.error,
        currentPeriodInteractions.error,
        previousPeriodInteractions.error,
        totalInteractionsAllTime.error,
        reliabilityMetrics.error,
      ].filter(Boolean).join("; ");

      throw new Error(errorMessages || "Error getting metrics")
    }

    // Extract metric values
    const { count: previousPeriodAgentCountData } = previousPeriodAgentCount.data
    const { count: currentPeriodInteractionsData } = currentPeriodInteractions.data
    const { count: previousPeriodInteractionsData } = previousPeriodInteractions.data
    const { count: totalInteractionsAllTimeData } = totalInteractionsAllTime.data
    const { reliabilityPercentageChange, currentReliability } = reliabilityMetrics.data

    console.log("Previous Period Agent Count", previousPeriodAgentCountData)
    console.log("Total Count", totalCount)
    console.log("Current Interactions", currentPeriodInteractionsData)
    console.log("Previous Interactions", previousPeriodInteractionsData)

    // Calculate percentage changes in parallel
    const [agentPercentageChange, interactionPercentageChange] = await Promise.all([
      OverviewHelpers.calculateAgentPercentageChange(
        totalCount,
        previousPeriodAgentCountData
      ),
      OverviewHelpers.calculateInteractionPercentageChange(
        currentPeriodInteractionsData,
        previousPeriodInteractionsData
      ),
    ])

    console.log("Agent Percentage Change", agentPercentageChange)
    console.log("Interaction Percentage Change", interactionPercentageChange)

    // Ensure metrics are valid numbers and prevent NaN values
    const safeAgentChange = Number.isFinite(agentPercentageChange) ? agentPercentageChange : 0
    const safeInteractionChange = Number.isFinite(interactionPercentageChange) ? interactionPercentageChange : 0
    const safeReliabilityChange = Number.isFinite(reliabilityPercentageChange) ? reliabilityPercentageChange : 0
    const safeReliability = Number.isFinite(currentReliability) ? currentReliability : 95

    // Construct final metrics object
    pendingMetrics = {
      totalAgents: totalCount,
      agentsRateChange: safeAgentChange,
      agentsRateChangeStatus: safeAgentChange >= 0 ? "positive" : "negative",
      totalInteractions: totalInteractionsAllTimeData,
      interactionRateChange: safeInteractionChange,
      rateChangeStatus: safeInteractionChange >= 0 ? "positive" : "negative",
      uptimePercentage: safeReliability,
      uptimeRateChange: safeReliabilityChange,
      uptimeRateChangeStatus: safeReliabilityChange >= 0 ? "positive" : "negative",
    }

    return { success: true, data: { metrics: pendingMetrics } }
  } catch (error) {
    console.error("Error getting dashboard metrics:", error)

    return {
      success: false,
      error: error instanceof Error ? error.message : "Error getting dashboard metrics",
      data: {
        metrics: defaultMetrics,
      },
    }
  }
}

/**
 * Configuration options for recent activities retrieval
 * @interface GetRecentActivitiesOptions
 * @property {string} userId - User's unique identifier
 * @property {AgentTypes.AgentSchema[]} [defaultAgents] - Optional pre-fetched agent data
 */
interface GetRecentActivitiesOptions {
  userId: string
  defaultAgents?: AgentTypes.AgentSchema[]
}

/**
 * Response structure for recent activities
 * @interface GetRecentActivitiesResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message if operation failed
 * @property {object} data - Activity data container
 * @property {OverviewTypes.RecentActivity[]} data.recentActivities - Recent user agent activities
 */
interface GetRecentActivitiesResponse {
  success: boolean
  error?: string
  data: {
    recentActivities: OverviewTypes.RecentActivity[]
  }
}

/**
 * Retrieves recent agent activity records for a user
 * Used to populate activity feeds and history timelines
 * 
 * @param {GetRecentActivitiesOptions} options - User context and optional cached data
 * @returns {Promise<GetRecentActivitiesResponse>} List of recent activities with success status
 */
export const getRecentActivities = async ({
  userId,
  defaultAgents,
}: GetRecentActivitiesOptions): Promise<GetRecentActivitiesResponse> => {
  // Validate required user ID
  if (!userId) {
    console.error("Missing required user ID for activities")
    return {
      success: false,
      error: "User ID is required",
      data: { recentActivities: [] },
    }
  }

  try {
    // Get agents (use provided or fetch from database)
    const agents = defaultAgents
      ? { success: true, data: { agents: defaultAgents } }
      : await AgentHelpers.getAgentsByUser(userId)

    // Validate agent retrieval
    if (!agents.success || !agents.data || !agents.data.agents) {
      throw new Error(agents.error || "No agents found")
    }

    // Extract agent IDs for querying activities
    const agentIds = agents.data.agents.map((agent) => agent.id)

    // Default limit of activities to return
    const ACTIVITY_LIMIT = 6;

    // Get recent activities for all user agents
    const recentActivities = await OverviewHelpers.getRecentActivities(
      agentIds,
      ACTIVITY_LIMIT
    )

    // Validate activities response
    if (!recentActivities.success || !Array.isArray(recentActivities.data?.recentActivities)) {
      throw new Error(recentActivities.error || "Error getting recent activities")
    }

    // Return activities (empty array if none found)
    return {
      success: true,
      data: { 
        recentActivities: recentActivities.data.recentActivities || [] 
      },
    }
  } catch (error) {
    console.error("Error getting recent activities:", error)

    return {
      success: false,
      error: error instanceof Error ? error.message : "Error getting recent activities",
      data: {
        recentActivities: [],
      },
    }
  }
}
