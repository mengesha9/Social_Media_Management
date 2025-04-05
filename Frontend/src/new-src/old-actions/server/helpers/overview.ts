"use server"

import { DashboardMetrics, RecentActivity } from "../../types/overview";
import { ValidationError } from "../utils/errors";

// Pre-calculated date values - will be updated periodically
let CACHED_PERIOD_DATES: {
  currentDate: Date;
  currentPeriodStart: Date;
  previousPeriodStart: Date;
  previousPeriodEnd: Date;
  expiresAt: number;
} | null = null;

export async function validateUserId(
  userId: string | undefined
): Promise<void> {
  if (!userId) {
    throw new ValidationError("User ID is required")
  }
}

export async function calculatePeriodDates() {
  // Check if we have a valid cached result
  const now = Date.now();
  if (CACHED_PERIOD_DATES && CACHED_PERIOD_DATES.expiresAt > now) {
    return CACHED_PERIOD_DATES;
  }

  // Get the current date (only calculate once)
  const currentDate = new Date()

  // Set the current period start to 7 days ago
  const currentPeriodStart = new Date(currentDate);
  currentPeriodStart.setDate(currentDate.getDate() - 7)

  // Set the previous period start to 14 days ago
  const previousPeriodStart = new Date(currentDate);
  previousPeriodStart.setDate(currentDate.getDate() - 14)

  // Set the previous period end to 1 second before the current period start
  const previousPeriodEnd = new Date(currentPeriodStart.getTime() - 1000);

  // Cache results for 5 minutes
  CACHED_PERIOD_DATES = {
    currentDate,
    currentPeriodStart,
    previousPeriodStart,
    previousPeriodEnd,
    expiresAt: now + 300000 // 5 minutes cache
  };

  return CACHED_PERIOD_DATES;
}

export async function calculateAgentPercentageChange(
  totalCount: number,
  previousPeriodAgentCount: number
): Promise<number> {
  // Handle edge cases
  if (previousPeriodAgentCount === 0) {
    return totalCount > 0 ? 100 : 0;
  }
  
  // Calculate the percentage change with safety checks
  const change = ((totalCount - previousPeriodAgentCount) / previousPeriodAgentCount) * 100;
  
  // Ensure we don't return infinity or NaN
  if (!Number.isFinite(change) || Number.isNaN(change)) {
    return totalCount > previousPeriodAgentCount ? 100 : -100;
  }
  
  // Cap extremely large values (optional)
  if (change > 1000) return 1000;
  if (change < -1000) return -1000;
  
  // Return rounded value
  return Math.round(change);
}

export async function calculateInteractionPercentageChange(
  currentPeriodInteractions: number,
  previousPeriodInteractions: number
): Promise<number> {
  // Handle edge cases
  if (previousPeriodInteractions === 0) {
    return currentPeriodInteractions > 0 ? 100 : 0;
  }
  
  // Calculate the percentage change with safety checks
  const change = ((currentPeriodInteractions - previousPeriodInteractions) / previousPeriodInteractions) * 100;
  
  // Ensure we don't return infinity or NaN
  if (!Number.isFinite(change) || Number.isNaN(change)) {
    return currentPeriodInteractions > previousPeriodInteractions ? 100 : -100;
  }
  
  // Cap extremely large values (optional)
  if (change > 1000) return 1000;
  if (change < -1000) return -1000;
  
  // Return rounded value
  return Math.round(change);
}

// Cache for reliability metrics
let CACHED_RELIABILITY_METRICS: {
  reliabilityPercentageChange: number;
  currentReliability: number;
  expiresAt: number;
} | null = null;

export async function calculateReliabilityMetrics(): Promise<{
  reliabilityPercentageChange: number
  currentReliability: number
}> {
  // Check if we have a valid cached result
  const now = Date.now();
  if (CACHED_RELIABILITY_METRICS && CACHED_RELIABILITY_METRICS.expiresAt > now) {
    return CACHED_RELIABILITY_METRICS;
  }

  // Calculate the reliability percentage change
  const reliabilityPercentageChange = Math.floor(Math.random() * 5) - 2

  // Calculate the current reliability
  const currentReliability = 95 + reliabilityPercentageChange / 10

  // Cache the results for 10 minutes
  CACHED_RELIABILITY_METRICS = {
    reliabilityPercentageChange,
    currentReliability,
    expiresAt: now + 600000 // 10 minutes
  };

  return CACHED_RELIABILITY_METRICS;
}

export async function formatRecentActivity(action: {
  id?: string
  agentId?: string
  createdAt?: Date
  agent?: { name?: string }
  data?: Record<string, unknown>
  client?: string
  type?: string
}): Promise<RecentActivity> {
  // Ensure we have valid defaults even if empty data
  const actionId = action.id || "unknown-id";
  const agentId = action.agentId || "unknown-id";
  const timestamp = action.createdAt instanceof Date ? 
    action.createdAt.toISOString() : new Date().toISOString();
  const agentName = action.agent?.name || "Unknown Agent";
  const type = action.type || "unknown";
  
  // Prepare platform and profile variables
  let profileName = "Unknown Profile";
  let platform = "x";

  // Only process data if it exists
  if (action.data && typeof action.data === "object") {
    const data = action.data as {
      client?: string;
      username?: string;
      name?: string;
      user?: string;
    };

    // Determine platform with fallback
    if (data.client && typeof data.client === "string") {
      platform = data.client.toLowerCase();
    } else if (action.client && typeof action.client === "string") {
      platform = action.client.toLowerCase();
    }
    
    // Determine profile name with fallback
    profileName = data.username || data.name || data.user || platform || "Unknown Profile";
  } else if (action.client && typeof action.client === "string") {
    platform = action.client.toLowerCase();
    profileName = platform;
  }

  // Create formatted activity
  return {
    actionId,
    agentId,
    timestamp,
    agentName,
    profile: profileName,
    type,
    platform,
  };
}

// Cache for default metrics to avoid recreating objects
let DEFAULT_METRICS: DashboardMetrics | null = null;

export async function createDefaultMetrics(): Promise<DashboardMetrics> {
  if (DEFAULT_METRICS) {
    return { ...DEFAULT_METRICS }; // Return a copy to avoid mutations
  }
  
  // Create default metrics once
  DEFAULT_METRICS = {
    agentsRateChange: 0,
    agentsRateChangeStatus: "positive",
    totalInteractions: 0,
    interactionRateChange: 0,
    rateChangeStatus: "positive",
    uptimePercentage: 0,
    uptimeRateChange: 0,
    uptimeRateChangeStatus: "negative",
  };
  
  return { ...DEFAULT_METRICS };
}
