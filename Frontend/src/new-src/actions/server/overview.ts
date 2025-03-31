"use server"

import { validateServerEnvVars } from "@/new-src/server/utils/env"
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
import { handleActionError } from "./utils/handle-error"

export const getDashboardMetrics = async (
  userId: string,
  signal?: AbortSignal
): Promise<{
  success: boolean
  error?: string
  metrics: DashboardMetrics
}> => {
  try {
    // Validate environment variables
    await validateServerEnvVars()
    
    // Validate userId
    if (!userId) {
      return {
        success: false,
        error: "User ID is required",
        metrics: await createDefaultMetrics(),
      }
    }

    const [agents, totalCount] = await Promise.all([
      OverviewQueries.getAgentsByUserId(userId, signal),
      OverviewQueries.getTotalAgentCountByUserId(userId, signal),
    ])

    if (agents.length === 0) {
      return {
        success: true,
        metrics: await createDefaultMetrics(),
      }
    }

    // Get period dates
    const { currentPeriodStart, previousPeriodStart } = await calculatePeriodDates()

    // Get the previous period agent count
    const previousPeriodAgentCount = await OverviewQueries.getPreviousPeriodAgentCount(
      userId,
      currentPeriodStart,
      signal
    )

    // Calculate the agent percentage change
    const agentPercentageChange = await calculateAgentPercentageChange(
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
    const interactionPercentageChange = await calculateInteractionPercentageChange(
      currentPeriodInteractions,
      previousPeriodInteractions
    )

    // Calculate reliability metrics
    const { reliabilityPercentageChange, currentReliability } = await calculateReliabilityMetrics()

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
        metrics: await createDefaultMetrics(),
      }
    }
    
    const defaultMetrics = await createDefaultMetrics()
    return handleActionError(error, { metrics: defaultMetrics })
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
    // Validate environment variables
    await validateServerEnvVars()
    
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

    // Process action data with Promise.all to handle async formatRecentActivity
    const recentActivities = await Promise.all(
      recentActionsResult.map(action => formatRecentActivity(action))
    )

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
