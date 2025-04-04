"use server"

import { getUserData, UserData } from "../utils/supabase/getUserData"
import * as AuthActions from "./auth"
import * as OverviewActions from "./overview"
import { AgentTypes, AuthTypes, OverviewTypes } from "./types"

/**
 * Fetch the common page data
 * @returns The common page data
 */
export async function fetchCommonPageData(): Promise<{
  success: boolean
  error?: string
  data?: {
    user: UserData
    agents: AgentTypes.AgentSchema[]
    agentStatus: AgentTypes.AgentStatusSchema
    completionStatus: AuthTypes.ProfileCompletion
  }
}> {
  try {
    const user = await getUserData()

    if (!user) {
      throw new Error("User not found")
    }

    const completionStatus = await AuthActions.checkProfileCompletion(
      user.id,
      user.agents
    )

    if (!completionStatus.success || !completionStatus.data) {
      throw new Error(
        completionStatus.error || "Error checking profile completion"
      )
    }

    const { agents, agentStatus } = completionStatus.data

    return {
      success: true,
      data: {
        user,
        agents,
        agentStatus,
        completionStatus: completionStatus.data.completionStatus,
      },
    }
  } catch (error) {
    console.error("Error fetching common page data: ", error)

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error fetching common page data",
    }
  }
}

/**
 * Fetch the overview page data
 * @returns The overview page data
 */
export async function fetchOverviewPageData(): Promise<{
  success: boolean
  error?: string
  data?: {
    user: UserData
    agents: AgentTypes.AgentSchema[]
    agentStatus: AgentTypes.AgentStatusSchema
    metrics: OverviewTypes.DashboardMetrics
    recentActivities: OverviewTypes.RecentActivity[]
    completionStatus: AuthTypes.ProfileCompletion
  }
}> {
  try {
    // Fetch the common page data
    const commonResponse = await fetchCommonPageData()

    // If the common page data is not fetched successfully, throw an error
    if (!commonResponse.success || !commonResponse.data) {
      throw new Error(commonResponse.error || "Error fetching common page data")
    }

    // Get the user and completion status from the common page data
    const { user, completionStatus, agents, agentStatus } = commonResponse.data

    // Fetch the metrics
    const metricsResponsePromise = OverviewActions.getDashboardMetrics(
      user.id,
      agents
    )

    // Fetch the recent activities
    const recentActivitiesResponsePromise = OverviewActions.getRecentActivities(
      user.id,
      agents
    )

    // Fetch the metrics and recent activities
    const [metricsResponse, recentActivitiesResponse] = await Promise.all([
      metricsResponsePromise,
      recentActivitiesResponsePromise,
    ])

    // If the metrics are not fetched successfully, throw an error
    if (!metricsResponse.success || !metricsResponse.data) {
      throw new Error(metricsResponse.error || "Error fetching metrics")
    }

    // If the recent activities are not fetched successfully, throw an error
    if (!recentActivitiesResponse.success || !recentActivitiesResponse.data) {
      throw new Error(
        recentActivitiesResponse.error || "Error fetching recent activities"
      )
    }

    // Get the metrics from the metrics response
    const { metrics } = metricsResponse.data

    // Get the recent activities from the recent activities response
    const { recentActivities } = recentActivitiesResponse.data

    return {
      success: true,
      data: {
        user,
        agents,
        agentStatus,
        metrics,
        recentActivities,
        completionStatus,
      },
    }
  } catch (error) {
    console.error("Error fetching overview page data: ", error)

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error fetching overview page data",
    }
  }
}

/**
 * Fetch the agents page data
 * @returns The agents page data
 */
export async function fetchAgentsPageData(): Promise<{
  success: boolean
  error?: string
  data?: {
    user: UserData
    agents: AgentTypes.AgentSchema[]
    agentStatus: AgentTypes.AgentStatusSchema
    completionStatus: AuthTypes.ProfileCompletion
  }
}> {
  try {
    // Fetch the common page data
    const commonResponse = await fetchCommonPageData()

    // If the common page data is not fetched successfully, throw an error
    if (!commonResponse.success || !commonResponse.data) {
      throw new Error(commonResponse.error || "Error fetching common page data")
    }

    // Get the user and completion status from the common page data
    const { user, completionStatus, agents, agentStatus } = commonResponse.data

    return {
      success: true,
      data: {
        user,
        agents,
        agentStatus,
        completionStatus,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error fetching agents page data: ", error)

    // Return false if the agents page data fails to fetch
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error fetching agents page data",
    }
  }
}
