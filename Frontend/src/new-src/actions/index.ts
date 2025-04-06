"use server"

// Actions
import * as AuthActions from "@/new-src/actions/auth"
import * as OverviewActions from "@/new-src/actions/overview"

// Types
import { AgentTypes, AuthTypes, OverviewTypes } from "@/new-src/actions/types"

// Utils
import { getUserData, UserData } from "@/new-src/utils/supabase/getUserData"

/**
 * Options for fetching common page data across the application
 * @interface FetchCommonPageDataOptions
 * @property {boolean} [withSubscriptions=true] - Include user subscription information
 * @property {boolean} [withAgentRuntimeSessions=true] - Include all agent runtime sessions
 * @property {boolean} [withOngoingAgentRuntimeSessions=true] - Include only ongoing agent runtime sessions
 */
interface FetchCommonPageDataOptions {
  withSubscriptions?: boolean
  withAgentRuntimeSessions?: boolean
  withOngoingAgentRuntimeSessions?: boolean
}

/**
 * Response structure for the fetchCommonPageData function
 * @interface FetchCommonPageDataResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} [data] - Result data when operation succeeds
 * @property {UserData} data.user - Complete user profile and related data
 * @property {AgentTypes.AgentSchema[]} data.agents - User's configured agents
 * @property {AgentTypes.AgentStatusSchema} data.agentStatus - Current runtime status of all agents
 * @property {AuthTypes.ProfileCompletion} data.completionStatus - User onboarding progress status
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
 * Fetches common data required across multiple pages of the application
 * This is a core utility function that centralizes data fetching for user context
 *
 * @param {FetchCommonPageDataOptions} options - Configuration options
 * @returns {Promise<FetchCommonPageDataResponse>} Standardized response with user data
 * @throws {Error} When unable to retrieve required user information
 */
export async function fetchCommonPageData({
  withSubscriptions = true,
  withAgentRuntimeSessions = true,
  withOngoingAgentRuntimeSessions = true,
}: FetchCommonPageDataOptions = {}): Promise<FetchCommonPageDataResponse> {
  try {
    // Fetch user data with specified options
    const userResponse = await getUserData({
      withSubscriptions,
      withAgentRuntimeSessions,
      withOngoingAgentRuntimeSessions,
    })

    // Early validation of user response
    if (!userResponse.success || !userResponse.data) {
      throw new Error(userResponse.error || "User not found")
    }

    // Check profile completion status with type safety
    const completionStatusResponse = await AuthActions.checkProfileCompletion({
      userId: userResponse.data.id,
      emailVerified: userResponse.data.emailVerified,
      agents: userResponse.data.agents as AgentTypes.AgentSchema[],
    })

    // Early validation of completion status response
    if (!completionStatusResponse.success || !completionStatusResponse.data) {
      throw new Error(
        completionStatusResponse.error || "Error checking profile completion"
      )
    }

    // Destructure the response data for clarity
    const { agents, agentStatus, completionStatus } =
      completionStatusResponse.data

    // Return consolidated data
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
    console.error("Error fetching common page data:", error)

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
 * Response structure for the Overview page data
 * @interface FetchOverviewPageResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} [data] - Result data when operation succeeds
 * @property {UserData} data.user - User profile information
 * @property {AuthTypes.ProfileCompletion} data.completionStatus - User onboarding progress
 * @property {AgentTypes.AgentSchema[]} data.agents - User's configured agents
 * @property {AgentTypes.AgentStatusSchema} data.agentStatus - Current runtime status of agents
 * @property {OverviewTypes.DashboardMetrics} data.metrics - Performance metrics for dashboard
 * @property {OverviewTypes.RecentActivity[]} data.recentActivities - Recent user agent activities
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
 * Fetches all data required for the Overview/Dashboard page
 * Combines common user data with dashboard-specific metrics and activity history
 *
 * @returns {Promise<FetchOverviewPageResponse>} Complete dashboard data package
 * @throws {Error} When unable to retrieve required data components
 */
export async function fetchOverviewPageData(): Promise<FetchOverviewPageResponse> {
  try {
    // Fetch common data as foundation
    const commonResponse = await fetchCommonPageData({
      withSubscriptions: false,
      withAgentRuntimeSessions: false,
      withOngoingAgentRuntimeSessions: false,
    })

    // Validate common data
    if (!commonResponse.success || !commonResponse.data) {
      throw new Error(commonResponse.error || "Error fetching common page data")
    }

    // Destructure common data for readability
    const { user, completionStatus, agents, agentStatus } = commonResponse.data

    // Optimize by making parallel requests for metrics and activities
    const [metricsResponse, recentActivitiesResponse] = await Promise.all([
      OverviewActions.getDashboardMetrics({
        userId: user.id,
        defaultAgents: agents,
      }),
      OverviewActions.getRecentActivities({
        userId: user.id,
        defaultAgents: agents,
      }),
    ])

    // Validate metrics response
    if (!metricsResponse.success || !metricsResponse.data) {
      throw new Error(metricsResponse.error || "Error fetching metrics")
    }

    // Validate activities response
    if (!recentActivitiesResponse.success || !recentActivitiesResponse.data) {
      throw new Error(
        recentActivitiesResponse.error || "Error fetching recent activities"
      )
    }

    // Extract data from responses
    const { metrics } = metricsResponse.data
    const { recentActivities } = recentActivitiesResponse.data

    // Return consolidated dashboard data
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
    console.error("Error fetching overview page data:", error)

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
 * Response structure for the Agents page data
 * @interface FetchAgentsPageDataResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} [data] - Result data when operation succeeds
 * @property {UserData} data.user - User profile information
 * @property {AuthTypes.ProfileCompletion} data.completionStatus - User onboarding progress
 * @property {AgentTypes.AgentSchema[]} data.agents - User's configured agents
 * @property {AgentTypes.AgentStatusSchema} data.agentStatus - Current runtime status of agents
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
 * Fetches all data required for the Agents management page
 * Uses common data fetching to provide agent-related information
 *
 * @returns {Promise<FetchAgentsPageDataResponse>} Complete agents page data package
 * @throws {Error} When unable to retrieve user or agent data
 */
export async function fetchAgentsPageData(): Promise<FetchAgentsPageDataResponse> {
  try {
    // Fetch common data which includes all needed agent information
    const commonResponse = await fetchCommonPageData({
      withSubscriptions: false,
      withAgentRuntimeSessions: false,
      withOngoingAgentRuntimeSessions: false,
    })

    // Validate common data
    if (!commonResponse.success || !commonResponse.data) {
      throw new Error(commonResponse.error || "Error fetching common page data")
    }

    // Extract relevant data for agents page
    const { user, completionStatus, agents, agentStatus } = commonResponse.data

    // Return the agents page data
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
    console.error("Error fetching agents page data:", error)

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Error fetching agents page data",
    }
  }
}
