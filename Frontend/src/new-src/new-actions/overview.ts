"use server"

// Actions
import { AgentHelpers, OverviewHelpers } from "@/new-src/new-actions/helpers"

// Types
import { AgentTypes, OverviewTypes } from "@/new-src/new-actions/types"

/**
 * Options for the getDashboardMetrics function
 * @param options - The options for the get dashboard metrics
 * @param options.userId - The user ID
 * @param options.defaultAgents - The default agents
 * @returns The dashboard metrics
 */
interface GetDashboardMetricsOptions {
  userId: string
  defaultAgents?: AgentTypes.AgentSchema[]
}

/**
 * Response for the getDashboardMetrics function
 * @param {boolean} success - Whether the operation was successful
 * @param {string} [error] - Error message if the operation failed
 * @param {object} data - The data returned if the operation was successful
 * @param {OverviewTypes.DashboardMetrics} data.metrics - The dashboard metrics
 */
interface GetDashboardMetricsResponse {
  success: boolean
  error?: string
  data: {
    metrics: OverviewTypes.DashboardMetrics
  }
}

/**
 * Get the dashboard metrics
 * @param {GetDashboardMetricsOptions} options - The options for the get dashboard metrics
 * @param {string} options.userId - The user ID
 * @param {AgentTypes.AgentSchema[]} [options.defaultAgents] - The default agents
 * @returns {GetDashboardMetricsResponse} The dashboard metrics
 * @returns {GetDashboardMetricsResponse.success} - Whether the operation was successful
 * @returns {GetDashboardMetricsResponse.error} - Error message if the operation failed
 * @returns {GetDashboardMetricsResponse.data} - The data returned if the operation was successful
 * @returns {GetDashboardMetricsResponse.data.metrics} - The dashboard metrics
 * @throws {Error} If the user ID is missing
 */
export const getDashboardMetrics = async ({
  userId,
  defaultAgents,
}: GetDashboardMetricsOptions): Promise<GetDashboardMetricsResponse> => {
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
  if (!userId) {
    // Log the error
    console.error("Missing required parameters")

    // Return false if the parameters are missing
    return {
      success: false,
      error: "User ID is required",
      data: {
        metrics: defaultMetrics,
      },
    }
  }

  try {
    // Get the agents
    const agents = defaultAgents
      ? { success: true, data: { agents: defaultAgents } }
      : await AgentHelpers.getAgentsByUser(userId) // If not, get the agents from the database

    // Validate the agents
    if (!agents || !agents.success) {
      throw new Error(agents.error || "No agents found")
    }

    // Assign the pending metrics
    let pendingMetrics = defaultMetrics

    // Get the total agents count
    const totalCount = agents.data.agents.length

    // If there are no agents, return the pending metrics
    if (totalCount === 0) {
      return { success: true, data: { metrics: pendingMetrics } }
    }

    // Get the period dates
    const periodDatesResponse = await OverviewHelpers.calculatePeriodDates()

    // Validate the period dates
    if (!periodDatesResponse.success || !periodDatesResponse.data) {
      throw new Error(periodDatesResponse.error || "Error getting period dates")
    }

    // Get the period dates
    const { currentPeriodStart, previousPeriodStart } = periodDatesResponse.data

    // Get the agent IDs
    const agentIds = agents.data.agents.map((agent) => agent.id)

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
          reliabilityMetrics.error ||
          "Error getting metrics"
      )
    }

    // Get the previous period agent count
    const { count: previousPeriodAgentCountData } =
      previousPeriodAgentCount.data

    // Get the current period interactions
    const { count: currentPeriodInteractionsData } =
      currentPeriodInteractions.data

    // Get the previous period interactions
    const { count: previousPeriodInteractionsData } =
      previousPeriodInteractions.data

    // Get the total interactions all time
    const { count: totalInteractionsAllTimeData } =
      totalInteractionsAllTime.data

    // Get the reliability metrics
    const { reliabilityPercentageChange, currentReliability } =
      reliabilityMetrics.data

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
 * Options for the getRecentActivities function
 * @param options - The options for the get recent activities
 * @param options.userId - The user ID
 * @param options.defaultAgents - The default agents
 * @returns The recent activities
 */
interface GetRecentActivitiesOptions {
  userId: string
  defaultAgents?: AgentTypes.AgentSchema[]
}

/**
 * Response for the getRecentActivities function
 * @param {boolean} success - Whether the operation was successful
 * @param {string} [error] - Error message if the operation failed
 * @param {object} data - The data returned if the operation was successful
 * @param {OverviewTypes.RecentActivity[]} data.recentActivities - The recent activities
 */
interface GetRecentActivitiesResponse {
  success: boolean
  error?: string
  data: {
    recentActivities: OverviewTypes.RecentActivity[]
  }
}

/**
 * Get the recent activities
 * @param {GetRecentActivitiesOptions} options - The options for the get recent activities
 * @param {string} options.userId - The user ID
 * @param {AgentTypes.AgentSchema[]} [options.defaultAgents] - The default agents
 * @returns {GetRecentActivitiesResponse} The recent activities
 * @returns {GetRecentActivitiesResponse.success} - Whether the operation was successful
 * @returns {GetRecentActivitiesResponse.error} - Error message if the operation failed
 * @returns {GetRecentActivitiesResponse.data} - The data returned if the operation was successful
 * @returns {GetRecentActivitiesResponse.data.recentActivities} - The recent activities
 */
export const getRecentActivities = async ({
  userId,
  defaultAgents,
}: GetRecentActivitiesOptions): Promise<GetRecentActivitiesResponse> => {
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
    // Get the provided agents
    const agents = defaultAgents
      ? { success: true, data: { agents: defaultAgents } }
      : await AgentHelpers.getAgentsByUser(userId) // If not, get the agents from the database

    // Validate the agents
    if (!agents || !agents.success || !agents.data || !agents.data.agents) {
      throw new Error(agents.error || "No agents found")
    }

    // Get the agent IDs
    const agentIds = agents.data.agents.map((agent) => agent.id)

    // Get the recent activities
    const recentActivities = await OverviewHelpers.getRecentActivities(
      agentIds,
      6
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
