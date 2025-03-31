"use server"

import { DashboardMetrics, RecentActivity } from "../types/overview"
import {
  calculateAgentPercentageChange,
  calculateInteractionPercentageChange,
  calculatePeriodDates,
  calculateReliabilityMetrics,
  createDefaultMetrics,
  formatRecentActivity
} from "./helpers/overview"
import * as OverviewQueries from "./queries/overview"
import { handleActionError } from "./utils/errors"

export const getDashboardMetrics = async (
  userId: string,
  signal?: AbortSignal
): Promise<{
  success: boolean
  error?: string
  metrics: DashboardMetrics
}> => {
  try {
    // Validate userId
    if (!userId) {
      return {
        success: false,
        error: "User ID is required",
        metrics: createDefaultMetrics(),
      }
    }

    const [agents, totalCount] = await Promise.all([
      OverviewQueries.getAgentsByUserId(userId, signal),
      OverviewQueries.getTotalAgentCountByUserId(userId, signal),
    ])

    if (agents.length === 0) {
      return {
        success: true,
        metrics: createDefaultMetrics(),
      }
    }

    // Get period dates
    const { currentPeriodStart, previousPeriodStart } = calculatePeriodDates()

    // Get the previous period agent count
    const previousPeriodAgentCount = await OverviewQueries.getPreviousPeriodAgentCount(
      userId,
      currentPeriodStart,
      signal
    )

    // Calculate the agent percentage change
    const agentPercentageChange = calculateAgentPercentageChange(
      totalCount,
      previousPeriodAgentCount
    )

    // Get the agent IDs
    const agentIds = agents.map((agent) => agent.id)

    // Get interaction counts
    const [currentPeriodInteractions, previousPeriodInteractions, totalInteractionsAllTime] = 
      await Promise.all([
        OverviewQueries.getCurrentPeriodInteractions(agentIds, currentPeriodStart, signal),
        OverviewQueries.getPreviousPeriodInteractions(
          agentIds,
          previousPeriodStart,
          currentPeriodStart,
          signal
        ),
        OverviewQueries.getTotalInteractionsAllTime(agentIds, signal)
      ])

    // Calculate the interaction percentage change
    const interactionPercentageChange = calculateInteractionPercentageChange(
      currentPeriodInteractions,
      previousPeriodInteractions
    )

    // Calculate reliability metrics
    const { reliabilityPercentageChange, currentReliability } = calculateReliabilityMetrics()

    const newMetrics: DashboardMetrics = {
      agents: agents.length,
      agentsRateChange: agentPercentageChange,
      agentsRateChangeStatus:
        agentPercentageChange >= 0 ? "positive" : "negative",
      totalInteractions: totalInteractionsAllTime,
      interactionRateChange: interactionPercentageChange,
      rateChangeStatus:
        interactionPercentageChange >= 0 ? "positive" : "negative",
      uptimePercentage: currentReliability,
      uptimeRateChange: reliabilityPercentageChange,
      uptimeRateChangeStatus:
        reliabilityPercentageChange >= 0 ? "positive" : "negative",
    }

    return {
      success: true,
      metrics: newMetrics,
    }
  } catch (error) {
    // Check if the error was due to an aborted request
    if (error instanceof Error && error.name === 'AbortError') {
      return {
        success: false,
        error: "Request was aborted",
        metrics: createDefaultMetrics(),
      }
    }
    
    return handleActionError(error, { metrics: createDefaultMetrics() })
  }
}

export const getRecentActivities = async (
  userId: string,
  signal?: AbortSignal
): Promise<{
  success: boolean
  error?: string
  recentActivities: RecentActivity[]
}> => {
  try {
    // Validate userId
    if (!userId) {
      return {
        success: false,
        error: "User ID is required",
        recentActivities: [],
      }
    }

    // Get user's agents
    const agents = await OverviewQueries.getAgentsByUserId(userId, signal)

    // Check if user has agents
    if (!agents || agents.length === 0) {
      return {
        success: true,
        recentActivities: [],
      }
    }

    const agentIds = agents.map((agent) => agent.id)

    // Fetch recent actions
    const recentActionsResult = await OverviewQueries.getRecentActions(agentIds, 4, signal)

    // Check if there are any actions
    if (!recentActionsResult || recentActionsResult.length === 0) {
      return {
        success: true,
        recentActivities: [],
      }
    }

    // Process action data
    const recentActivities: RecentActivity[] = recentActionsResult.map(formatRecentActivity)

    return {
      success: true,
      recentActivities,
    }
  } catch (error) {
    // Check if the error was due to an aborted request
    if (error instanceof Error && error.name === 'AbortError') {
      return {
        success: false,
        error: "Request was aborted",
        recentActivities: [],
      }
    }
    
    return handleActionError(error, { recentActivities: [] })
  }
}
