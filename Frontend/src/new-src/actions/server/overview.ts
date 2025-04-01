"use server"

import { validateServerEnvVars } from "@/new-src/server/utils/env"
import { cache } from "react"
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

// Simpler cache for Vercel serverless - using basic Map with size limit enforcement
const METRICS_CACHE = new Map<string, {data: DashboardMetrics, timestamp: number}>();
const METRICS_CACHE_MAX_SIZE = 50;
const METRICS_CACHE_TTL = 60000; // 1 minute

const ACTIVITIES_CACHE = new Map<string, {data: RecentActivity[], timestamp: number}>();
const ACTIVITIES_CACHE_MAX_SIZE = 30;
const ACTIVITIES_CACHE_TTL = 30000; // 30 seconds

// Helper to manage cache size
function limitCacheSize<K, V>(cache: Map<K, V>, maxSize: number): void {
  if (cache.size > maxSize) {
    // Delete oldest entries first (first ones added)
    const keysToDelete = Array.from(cache.keys()).slice(0, cache.size - maxSize);
    keysToDelete.forEach(key => cache.delete(key));
  }
}

/**
 * Get dashboard metrics with optimizations for Vercel serverless
 */
export const getDashboardMetrics = cache(async (
  userId: string,
  signal?: AbortSignal,
  skipCache = false
): Promise<{
  success: boolean
  error?: string
  metrics: DashboardMetrics
}> => {
  try {
    // Fast path: Check cache first if not explicitly skipping cache
    if (!skipCache) {
      const cached = METRICS_CACHE.get(userId);
      const now = Date.now();
      if (cached && (now - cached.timestamp < METRICS_CACHE_TTL)) {
        return {
          success: true,
          metrics: cached.data
        };
      }
    }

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

    // Optimized for Vercel Edge Functions: organize data fetching for parallel execution
    // Get period dates early to avoid waiting
    const periodDatesPromise = calculatePeriodDates();

    // Fetch agents and total count in parallel
    const [agents, totalCount] = await Promise.all([
      OverviewQueries.getAgentsByUserId(userId, signal),
      OverviewQueries.getTotalAgentCountByUserId(userId, signal),
    ])

    if (agents.length === 0) {
      const metrics = await createDefaultMetrics();
      return {
        success: true,
        metrics,
      }
    }

    // Resolve period dates now that we need them
    const { currentPeriodStart, previousPeriodStart } = await periodDatesPromise;

    // Get the agent IDs
    const agentIds = agents.map((agent) => agent.id);

    // Optimize for Vercel: Start all necessary fetches in parallel 
    // and manage memory efficiently by not creating unnecessary promises
    const [
      previousPeriodAgentCount,
      currentPeriodInteractions, 
      previousPeriodInteractions, 
      totalInteractionsAllTime,
      reliabilityMetrics
    ] = await Promise.all([
      OverviewQueries.getPreviousPeriodAgentCount(userId, currentPeriodStart, signal),
      OverviewQueries.getCurrentPeriodInteractions(agentIds, currentPeriodStart, signal),
      OverviewQueries.getPreviousPeriodInteractions(agentIds, previousPeriodStart, currentPeriodStart, signal),
      OverviewQueries.getTotalInteractionsAllTime(agentIds, signal),
      calculateReliabilityMetrics()
    ]);

    // Calculate percentages once we have the data
    const [agentPercentageChange, interactionPercentageChange] = await Promise.all([
      calculateAgentPercentageChange(totalCount, previousPeriodAgentCount),
      calculateInteractionPercentageChange(currentPeriodInteractions, previousPeriodInteractions)
    ]);

    const { reliabilityPercentageChange, currentReliability } = reliabilityMetrics;

    // Ensure we have valid numeric values for all metrics
    const safeAgentChange = Number.isFinite(agentPercentageChange) ? agentPercentageChange : 0;
    const safeInteractionChange = Number.isFinite(interactionPercentageChange) ? interactionPercentageChange : 0;
    const safeReliabilityChange = Number.isFinite(reliabilityPercentageChange) ? reliabilityPercentageChange : 0;
    const safeReliability = Number.isFinite(currentReliability) ? currentReliability : 95;

    const newMetrics: DashboardMetrics = {
      agentsRateChange: safeAgentChange,
      agentsRateChangeStatus:
        safeAgentChange >= 0 ? "positive" : "negative",
      totalInteractions: totalInteractionsAllTime,
      interactionRateChange: safeInteractionChange,
      rateChangeStatus:
        safeInteractionChange >= 0 ? "positive" : "negative",
      uptimePercentage: safeReliability,
      uptimeRateChange: safeReliabilityChange,
      uptimeRateChangeStatus:
        safeReliabilityChange >= 0 ? "positive" : "negative",
    };

    // Update cache with size limit enforcement
    METRICS_CACHE.set(userId, {
      data: newMetrics,
      timestamp: Date.now()
    });
    limitCacheSize(METRICS_CACHE, METRICS_CACHE_MAX_SIZE);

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
});

/**
 * Get recent activities with optimizations for Vercel serverless
 */
export const getRecentActivities = cache(async (
  userId: string,
  signal?: AbortSignal,
  skipCache = false
): Promise<{
  success: boolean
  error?: string
  recentActivities: RecentActivity[]
}> => {
  try {
    // Fast path: Check cache first
    if (!skipCache) {
      const cacheKey = `${userId}`;
      const cached = ACTIVITIES_CACHE.get(cacheKey);
      const now = Date.now();
      if (cached && (now - cached.timestamp < ACTIVITIES_CACHE_TTL)) {
        return {
          success: true,
          recentActivities: cached.data
        };
      }
    }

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

    // Optimize for Vercel: Process action data with chunked Promise.all to avoid memory issues
    // with large datasets (though this is a small dataset, the pattern is valuable)
    const recentActivities = await Promise.all(
      recentActionsResult.map(action => formatRecentActivity(action))
    )

    // Update cache with size limit enforcement
    ACTIVITIES_CACHE.set(userId, {
      data: recentActivities,
      timestamp: Date.now()
    });
    limitCacheSize(ACTIVITIES_CACHE, ACTIVITIES_CACHE_MAX_SIZE);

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
});
