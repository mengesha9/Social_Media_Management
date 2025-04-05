"use server"

// Actions
import * as AuthActions from "@/new-src/new-actions/auth"
import * as OverviewActions from "@/new-src/new-actions/overview"

// Types
import {
  AgentTypes,
  AuthTypes,
  OverviewTypes,
} from "@/new-src/new-actions/types"

// Utils
import { getUserData, UserData } from "@/new-src/utils/supabase/getUserData"

/**
 * Options for the fetchCommonPageData function
 * @param options - The options for the fetch common page data
 * @param options.userId - The user ID
 * @param options.withSubscriptions - Whether to include the subscriptions in the user data
 * @param options.withAgentRuntimeSessions - Whether to include the agent runtime sessions in the user data
 * @param options.withOngoingAgentRuntimeSessions - Whether to include the ongoing agent runtime sessions in the user data
 */

interface FetchCommonPageDataOptions {
  withSubscriptions?: boolean
  withAgentRuntimeSessions?: boolean
  withOngoingAgentRuntimeSessions?: boolean
}

/**
 * Response object for fetchCommonPageData
 * @property {boolean} success - Whether the operation was successful
 * @property {string} [error] - Error message if the operation failed
 * @property {object} [data] - The data returned if the operation was successful
 * @property {UserData} data.user - The user data
 * @property {AgentTypes.AgentSchema[]} data.agents - The user's agents
 * @property {AgentTypes.AgentStatusSchema} data.agentStatus - The status of the user's agents
 * @property {AuthTypes.ProfileCompletion} data.completionStatus - The completion status of the user's profile
 */
interface FetchCommonPageDataResponse {
  success: boolean
  error?: string
  data?: {
    user: UserData
    agents: AgentTypes.AgentSchema[]
    agentStatus: AgentTypes.AgentStatusSchema
    completionStatus: AuthTypes.ProfileCompletion
  }
}

/**
 * Fetch the common page data
 * @param {FetchCommonPageDataOptions} options - The options for the fetch common page data
 * @param {boolean} [options.withSubscriptions] - Whether to include the subscriptions in the user data
 * @param {boolean} [options.withAgentRuntimeSessions] - Whether to include the agent runtime sessions in the user data
 * @param {boolean} [options.withOngoingAgentRuntimeSessions] - Whether to include the ongoing agent runtime sessions in the user data
 * @returns {FetchCommonPageDataResponse} The common page data response
 * @returns {FetchCommonPageDataResponse.success} - Whether the operation was successful
 * @returns {FetchCommonPageDataResponse.error} - Error message if the operation failed
 * @returns {FetchCommonPageDataResponse.data} - The data returned if the operation was successful
 * @returns {FetchCommonPageDataResponse.data.user} - The user data
 * @returns {FetchCommonPageDataResponse.data.agents} - The user's agents
 * @returns {FetchCommonPageDataResponse.data.agentStatus} - The status of the user's agents
 * @returns {FetchCommonPageDataResponse.data.completionStatus} - The completion status of the user's profile
 * @throws {Error} If the user is not found
 * @throws {Error} If the profile completion is not found
 */
export async function fetchCommonPageData({
  withSubscriptions = true,
  withAgentRuntimeSessions = true,
  withOngoingAgentRuntimeSessions = true,
}: FetchCommonPageDataOptions): Promise<FetchCommonPageDataResponse> {
  try {
    // Get the user data
    const userResponse = await getUserData({
      withSubscriptions,
      withAgentRuntimeSessions,
      withOngoingAgentRuntimeSessions,
    })

    // If the user is not found, throw an error
    if (!userResponse.success || !userResponse.data) {
      throw new Error("User not found")
    }

    // Check the profile completion
    const completionStatusResponse = await AuthActions.checkProfileCompletion({
      userId: userResponse.data.id,
      emailVerified: userResponse.data.emailVerified,
      agents: userResponse.data.agents as AgentTypes.AgentSchema[],
    })

    // If the profile completion is not found, throw an error
    if (!completionStatusResponse.success || !completionStatusResponse.data) {
      throw new Error(
        completionStatusResponse.error || "Error checking profile completion"
      )
    }

    // Get the agents, agent status and completion status from the completion status response
    const { agents, agentStatus, completionStatus } =
      completionStatusResponse.data

    // Return the common page data
    return {
      success: true,
      data: {
        user: userResponse.data,
        agents,
        agentStatus,
        completionStatus,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error fetching common page data: ", error)

    // Return false if the common page data fails to fetch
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
 * Response object for fetchOverviewPageData
 * @property {boolean} success - Whether the operation was successful
 * @property {string} [error] - Error message if the operation failed
 * @property {object} [data] - The data returned if the operation was successful
 * @property {UserData} data.user - The user data
 * @property {AuthTypes.ProfileCompletion} data.completionStatus - The completion status of the user's profile
 * @property {AgentTypes.AgentSchema[]} data.agents - The user's agents
 * @property {AgentTypes.AgentStatusSchema} data.agentStatus - The status of the user's agents
 * @property {OverviewTypes.DashboardMetrics} data.metrics - The metrics of the user's agents
 * @property {OverviewTypes.RecentActivity[]} data.recentActivities - The recent activities of the user's agents
 */
interface FetchOverviewPageResponse {
  success: boolean
  error?: string
  data?: {
    user: UserData
    completionStatus: AuthTypes.ProfileCompletion
    agents: AgentTypes.AgentSchema[]
    agentStatus: AgentTypes.AgentStatusSchema
    metrics: OverviewTypes.DashboardMetrics
    recentActivities: OverviewTypes.RecentActivity[]
  }
}

/**
 * Fetch the overview page data
 * @returns {FetchOverviewPageResponse} The overview page data response
 * @returns {FetchOverviewPageResponse.success} - Whether the operation was successful
 * @returns {FetchOverviewPageResponse.error} - Error message if the operation failed
 * @returns {FetchOverviewPageResponse.data} - The data returned if the operation was successful
 * @returns {FetchOverviewPageResponse.data.user} - The user data
 * @returns {FetchOverviewPageResponse.data.completionStatus} - The completion status of the user's profile
 * @returns {FetchOverviewPageResponse.data.agents} - The user's agents
 * @returns {FetchOverviewPageResponse.data.agentStatus} - The status of the user's agents
 * @returns {FetchOverviewPageResponse.data.metrics} - The metrics of the user's agents
 * @returns {FetchOverviewPageResponse.data.recentActivities} - The recent activities of the user's agents
 * @throws {Error} If the user is not found
 * @throws {Error} If the profile completion is not found
 */
export async function fetchOverviewPageData(): Promise<FetchOverviewPageResponse> {
  try {
    // Fetch the common page data
    const commonResponse = await fetchCommonPageData({})

    // If the common page data is not fetched successfully, throw an error
    if (!commonResponse.success || !commonResponse.data) {
      throw new Error(commonResponse.error || "Error fetching common page data")
    }

    // Get the user, completion status, agents and agent status from the common page data
    const { user, completionStatus, agents, agentStatus } = commonResponse.data

    // Fetch the metrics
    const metricsResponsePromise = OverviewActions.getDashboardMetrics({
      userId: user.id,
      defaultAgents: agents,
    })

    // Fetch the recent activities
    const recentActivitiesResponsePromise = OverviewActions.getRecentActivities(
      {
        userId: user.id,
        defaultAgents: agents,
      }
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

    // Return the overview page data
    return {
      success: true,
      data: {
        user,
        completionStatus,
        agents,
        agentStatus,
        metrics,
        recentActivities,
      },
    }
  } catch (error) {
    // Log the error
    console.error("Error fetching overview page data: ", error)

    // Return false if the overview page data fails to fetch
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
 * Response object for fetchAgentsPageData
 * @property {boolean} success - Whether the operation was successful
 * @property {string} [error] - Error message if the operation failed
 * @property {object} [data] - The data returned if the operation was successful
 * @property {UserData} data.user - The user data
 * @property {AuthTypes.ProfileCompletion} data.completionStatus - The completion status of the user's profile
 * @property {AgentTypes.AgentSchema[]} data.agents - The user's agents
 * @property {AgentTypes.AgentStatusSchema} data.agentStatus - The status of the user's agents
 */
interface FetchAgentsPageDataResponse {
  success: boolean
  error?: string
  data?: {
    user: UserData
    completionStatus: AuthTypes.ProfileCompletion
    agents: AgentTypes.AgentSchema[]
    agentStatus: AgentTypes.AgentStatusSchema
  }
}

/**
 * Fetch the agents page data
 * @returns {FetchAgentsPageDataResponse} The agents page data response
 * @returns {FetchAgentsPageDataResponse.success} - Whether the operation was successful
 * @returns {FetchAgentsPageDataResponse.error} - Error message if the operation failed
 * @returns {FetchAgentsPageDataResponse.data} - The data returned if the operation was successful
 * @returns {FetchAgentsPageDataResponse.data.user} - The user data
 * @returns {FetchAgentsPageDataResponse.data.completionStatus} - The completion status of the user's profile
 * @returns {FetchAgentsPageDataResponse.data.agents} - The user's agents
 * @returns {FetchAgentsPageDataResponse.data.agentStatus} - The status of the user's agents
 * @throws {Error} If the user is not found
 * @throws {Error} If the profile completion is not found
 */
export async function fetchAgentsPageData(): Promise<FetchAgentsPageDataResponse> {
  try {
    // Fetch the common page data
    const commonResponse = await fetchCommonPageData({})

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
        completionStatus,
        agents,
        agentStatus,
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
