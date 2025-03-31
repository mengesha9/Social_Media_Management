"use server"

import { getAgents } from "@/new-src/actions/server/agents"
import { getIsVerified, getProfileCompletion } from "@/new-src/actions/server/auth"
import { getDashboardMetrics, getRecentActivities } from "@/new-src/actions/server/overview"
import { Agent, AgentStatus } from "@/new-src/actions/types/agent"
import { ProfileCompletion } from "@/new-src/actions/types/auth"
import { DashboardMetrics, RecentActivity } from "@/new-src/actions/types/overview"
import { validateServerEnvVars } from "@/new-src/server/utils/env"
import { notFound } from "next/navigation"
import { cache } from "react"
import { getUserId } from "./auth"
import { fetchWithAuthServer } from "./fetch-server-utils"
import { createAbortController } from "./fetch-utils"

/**
 * Fetch with authentication and error handling for server components
 * Optimized for serverless environments with automatic retries
 */
export async function fetchDataWithAuth<T>(
  url: string,
  options: RequestInit = {},
  defaultValue: T,
  signal?: AbortSignal,
  priority: number = 1 // Lower number = higher priority
): Promise<T> {
  // Configure retry parameters based on priority
  const maxRetries = priority === 0 ? 3 : priority === 1 ? 2 : 1;
  const retryDelay = 300 * (priority + 1); // Exponential backoff based on priority
  
  let attempts = 0;
  
  // Retry logic for cold starts and transient errors
  while (attempts <= maxRetries) {
    try {
      await validateServerEnvVars();
      
      // Add headers for Vercel analytics and metrics
      const enhancedOptions = {
        ...options,
        headers: {
          ...options.headers,
          'x-vercel-ip-country': 'true', // Enable country detection
          'x-priority': String(priority), // Custom header to track priority
        },
        signal,
        // For high-priority requests, use higher priority fetch
        ...(priority === 0 ? { priority: 'high' as RequestInit['priority'] } : {}),
      };
      
      const response = await fetchWithAuthServer(url, enhancedOptions);
      
      if (!response.ok) {
        if (response.status >= 500 && attempts < maxRetries) {
          // Server error - retry
          attempts++;
          await new Promise(r => setTimeout(r, retryDelay * attempts));
          continue;
        }
        
        console.error(`Error fetching data: ${response.status} ${response.statusText}`);
        return defaultValue;
      }
      
      return await response.json();
    } catch (error) {
      if (error instanceof Error) {
        // Network errors might be recoverable with retry
        if (error.name === 'AbortError' || attempts >= maxRetries) {
          console.error("Request aborted or max retries reached:", error);
          return defaultValue;
        }
        
        attempts++;
        await new Promise(r => setTimeout(r, retryDelay * attempts));
      } else {
        console.error("Error in fetchDataWithAuth:", error);
        return defaultValue;
      }
    }
  }
  
  return defaultValue;
}

/**
 * Common data needed across multiple dashboard pages
 */
export type CommonDashboardData = {
  userId: string
  isVerified: boolean
  profileCompletion: ProfileCompletion
}

/**
 * Fetch common data needed across multiple dashboard pages with React cache
 * Optimized for Vercel serverless deployment
 */
export const fetchCommonDashboardData = cache(
  async (
    signal?: AbortSignal,
    timeoutMs: number = 30000
  ): Promise<CommonDashboardData> => {
    // Create abort controller if not provided
    let controllerObj = undefined;
    if (!signal) {
      controllerObj = await createAbortController(timeoutMs);
    }
    
    try {
      // Get the user ID first with high priority
      const userId = await getUserId();
      
      // Validate environment variables in parallel with other operations
      const envValidationPromise = validateServerEnvVars();
      
      // Fetch profile data in parallel
      const [isVerified, profileCompletion] = await Promise.all([
        getIsVerified(),
        getProfileCompletion(),
        envValidationPromise // ensure environment variables are validated
      ]);
  
      return {
        userId,
        isVerified,
        profileCompletion
      };
    } finally {
      // Clean up if we created our own controller
      if (controllerObj) {
        controllerObj.clear();
      }
    }
  }
);

/**
 * Fetch data needed for the overview page with Vercel-optimized data loading
 */
export async function fetchOverviewPageData(
  signal?: AbortSignal,
  timeoutMs: number = 30000,
  forceRefresh: boolean = false // Flag to force refresh all data
): Promise<{
  common: CommonDashboardData
  metrics: DashboardMetrics
  agents: Agent[]
  agentStatus: AgentStatus
  recentActivities: RecentActivity[]
}> {
  // Create abort controller if not provided
  let controllerObj = undefined;
  let abortSignal = signal;
  
  if (!signal) {
    controllerObj = await createAbortController(timeoutMs);
    abortSignal = controllerObj.signal;
  }
  
  try {
    // Start the common data fetch early with highest priority
    const commonPromise = fetchCommonDashboardData(abortSignal);
    
    // Await common data to get userId
    const common = await commonPromise;
    
    // Start all data fetches in parallel with skip cache option if forceRefresh
    const dashboardMetricsPromise = getDashboardMetrics(common.userId, abortSignal, forceRefresh);
    
    // Fetch less critical data with lower priority to prioritize metrics
    const agentsPromise = getAgents(common.userId, abortSignal);
    const recentActivitiesPromise = getRecentActivities(common.userId, abortSignal, forceRefresh);
    
    // Wait for all promises to resolve
    const [dashboardMetrics, agents, recentActivities] = await Promise.all([
      dashboardMetricsPromise,
      agentsPromise,
      recentActivitiesPromise
    ]);
    
    // Handle potential errors
    if (!dashboardMetrics.success) {
      console.error("Error fetching dashboard metrics:", dashboardMetrics.error);
    }
    
    if (!agents.success) {
      console.error("Error fetching agents:", agents.error);
    }
    
    if (!recentActivities.success) {
      console.error("Error fetching recent activities:", recentActivities.error);
    }
    
    return {
      common,
      metrics: dashboardMetrics.metrics,
      agents: agents.agents,
      agentStatus: agents.agentStatus,
      recentActivities: recentActivities.recentActivities
    };
  } finally {
    // Clean up if we created our own controller
    if (controllerObj) {
      controllerObj.clear();
    }
  }
}

/**
 * Fetch data needed for the agents page with optimized Vercel edge caching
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
  let controllerObj = undefined;
  let abortSignal = signal;
  
  if (!signal) {
    controllerObj = await createAbortController(timeoutMs);
    abortSignal = controllerObj.signal;
  }
  
  try {
    // Start common data fetch with high priority
    const commonPromise = fetchCommonDashboardData(abortSignal);
    
    // Get the common data first to ensure we have the user ID
    const common = await commonPromise;
    
    // Fetch agents data with medium priority
    const agentsResult = await getAgents(common.userId, abortSignal);
    
    if (!agentsResult.success) {
      console.error("Error fetching agents:", agentsResult.error);
      notFound();
    }
    
    return {
      common,
      agents: agentsResult.agents,
      agentStatus: agentsResult.agentStatus
    };
  } finally {
    // Clean up if we created our own controller
    if (controllerObj) {
      controllerObj.clear();
    }
  }
} 