import { getAgents } from "@/new-src/actions/server/agents"
import { getIsVerified, getProfileCompletion } from "@/new-src/actions/server/auth"
import { getDashboardMetrics, getRecentActivities } from "@/new-src/actions/server/overview"
import { Agent, AgentStatus } from "@/new-src/actions/types/agent"
import { ProfileCompletion } from "@/new-src/actions/types/auth"
import { DashboardMetrics, RecentActivity } from "@/new-src/actions/types/overview"
import { notFound } from "next/navigation"
import { getUserId } from "./auth"
import { createAbortController } from "./fetch-utils"

/**
 * Common data needed across multiple dashboard pages
 */
export type CommonDashboardData = {
  userId: string
  isVerified: boolean
  profileCompletion: ProfileCompletion
}

/**
 * Fetch common data needed across multiple dashboard pages
 */
export async function fetchCommonDashboardData(
  signal?: AbortSignal,
  timeoutMs: number = 30000
): Promise<CommonDashboardData> {
  // Create abort controller if not provided
  const controller = signal ? undefined : createAbortController(timeoutMs);
  
  try {
    const userId = await getUserId()
    const [isVerified, profileCompletion] = await Promise.all([
      getIsVerified(),
      getProfileCompletion()
    ])

    return {
      userId,
      isVerified,
      profileCompletion
    }
  } finally {
    // Clean up if we created our own controller
    controller?.clear();
  }
}

/**
 * Fetch data needed for the overview page
 */
export async function fetchOverviewPageData(
  signal?: AbortSignal,
  timeoutMs: number = 30000
): Promise<{
  common: CommonDashboardData
  metrics: DashboardMetrics
  agents: Agent[]
  agentStatus: AgentStatus
  recentActivities: RecentActivity[]
}> {
  // Create abort controller if not provided
  const controller = signal ? undefined : createAbortController(timeoutMs);
  const abortSignal = signal || controller?.signal;
  
  try {
    const common = await fetchCommonDashboardData(abortSignal)
    
    // Fetch all data in parallel
    const [dashboardMetrics, agents, recentActivities] = await Promise.all([
      getDashboardMetrics(common.userId, abortSignal),
      getAgents(common.userId, abortSignal),
      getRecentActivities(common.userId, abortSignal)
    ])
    
    // Handle potential errors
    if (!dashboardMetrics.success) {
      console.error("Error fetching dashboard metrics:", dashboardMetrics.error)
    }
    
    if (!agents.success) {
      console.error("Error fetching agents:", agents.error)
    }
    
    if (!recentActivities.success) {
      console.error("Error fetching recent activities:", recentActivities.error)
    }
    
    return {
      common,
      metrics: dashboardMetrics.metrics,
      agents: agents.agents,
      agentStatus: agents.agentStatus,
      recentActivities: recentActivities.recentActivities
    }
  } finally {
    // Clean up if we created our own controller
    controller?.clear();
  }
}

/**
 * Fetch data needed for the agents page
 */
export async function fetchAgentsPageData(
  signal?: AbortSignal,
  timeoutMs: number = 30000
): Promise<{
  common: CommonDashboardData
  agents: Agent[]
  agentStatus: AgentStatus
}> {
  // Create abort controller if not provided
  const controller = signal ? undefined : createAbortController(timeoutMs);
  const abortSignal = signal || controller?.signal;
  
  try {
    const common = await fetchCommonDashboardData(abortSignal)
    const agentsResult = await getAgents(common.userId, abortSignal)
    
    if (!agentsResult.success) {
      console.error("Error fetching agents:", agentsResult.error)
      notFound()
    }
    
    return {
      common,
      agents: agentsResult.agents,
      agentStatus: agentsResult.agentStatus
    }
  } finally {
    // Clean up if we created our own controller
    controller?.clear();
  }
} 