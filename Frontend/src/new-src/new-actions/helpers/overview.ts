"use server"

import { db } from "@/db"
import { actionsTable, agentsTable } from "@/db/schema"
import { OverviewTypes } from "@/new-src/new-actions/types"
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm"

/**
 * Response structure for period dates calculation
 * @interface PeriodDatesResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} [data] - Result data when operation succeeds
 * @property {Date} data.currentDate - Current date/time
 * @property {Date} data.currentPeriodStart - Start of current period (7 days ago)
 * @property {Date} data.previousPeriodStart - Start of previous period (14 days ago)
 * @property {Date} data.previousPeriodEnd - End of previous period (end of 8 days ago)
 */
interface PeriodDatesResponse {
  success: boolean;
  error?: string;
  data?: {
    currentDate: Date;
    currentPeriodStart: Date;
    previousPeriodStart: Date;
    previousPeriodEnd: Date;
  };
}

/**
 * Response structure for count queries
 * @interface CountResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} data - Result data container
 * @property {number} data.count - The count value result
 */
interface CountResponse {
  success: boolean;
  error?: string;
  data: {
    count: number;
  };
}

/**
 * Calculates the date ranges for current and previous periods
 * Used for comparative metrics across periods (e.g., this week vs last week)
 * 
 * @returns {Promise<PeriodDatesResponse>} Date ranges for analytics
 */
export async function calculatePeriodDates(): Promise<PeriodDatesResponse> {
  try {
    const currentDate = new Date();

    // Calculate period start dates
    const currentPeriodStart = new Date(currentDate);
    currentPeriodStart.setDate(currentDate.getDate() - 7); // 7 days ago
    
    const previousPeriodStart = new Date(currentDate);
    previousPeriodStart.setDate(currentDate.getDate() - 14); // 14 days ago
    
    // Previous period ends right before current period
    const previousPeriodEnd = new Date(currentPeriodStart);
    previousPeriodEnd.setSeconds(previousPeriodEnd.getSeconds() - 1);

    return {
      success: true,
      data: {
        currentDate,
        currentPeriodStart,
        previousPeriodStart,
        previousPeriodEnd,
      },
    };
  } catch (error) {
    console.error("Error calculating period dates:", error);
    
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "Failed to calculate period dates",
    };
  }
}

/**
 * Retrieves the count of agents that existed before the current period
 * Used for calculating period-over-period growth in agent count
 * 
 * @param {string} userId - User's unique identifier
 * @param {Date} currentPeriodStart - Start of current period
 * @returns {Promise<CountResponse>} Count of agents in previous period
 */
export const getPreviousPeriodAgentCount = async (
  userId: string,
  currentPeriodStart: Date
): Promise<CountResponse> => {
  // Validate required parameters
  if (!userId) {
    console.error("Missing required user ID");
    return {
      success: false,
      error: "User ID is required",
      data: { count: 0 },
    };
  }

  try {
    // Count agents created before current period
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(agentsTable)
      .where(
        and(
          eq(agentsTable.userId, userId),
          lt(agentsTable.createdAt, currentPeriodStart)
        )
      );

    // Validate query result
    if (!result || result.length === 0) {
      return {
        success: true,
        data: { count: 0 },
      };
    }

    return {
      success: true,
      data: { count: result[0].count },
    };
  } catch (error) {
    console.error("Error getting previous period agent count:", error);
    
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "Failed to get previous period agent count",
      data: { count: 0 },
    };
  }
};

/**
 * Retrieves the count of interactions during the current period
 * Used for measuring recent activity levels
 * 
 * @param {string[]} agentIds - List of agent IDs to count interactions for
 * @param {Date} currentPeriodStart - Start of current period
 * @returns {Promise<CountResponse>} Count of interactions in current period
 */
export const getCurrentPeriodInteractions = async (
  agentIds: string[],
  currentPeriodStart: Date
): Promise<CountResponse> => {
  // Validate required parameters
  if (!agentIds || !Array.isArray(agentIds)) {
    console.error("Invalid or missing agent IDs");
    return {
      success: false,
      error: "Valid agent IDs array is required",
      data: { count: 0 },
    };
  }

  // Early return for empty agent list
  if (agentIds.length === 0) {
    return {
      success: true,
      data: { count: 0 },
    };
  }

  try {
    // Count interactions from current period start to now
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(
        and(
          inArray(actionsTable.agentId, agentIds),
          gte(actionsTable.createdAt, currentPeriodStart)
        )
      );

    // Validate query result
    if (!result || result.length === 0) {
      return {
        success: true,
        data: { count: 0 },
      };
    }

    return {
      success: true,
      data: { count: result[0].count },
    };
  } catch (error) {
    console.error("Error getting current period interactions:", error);
    
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "Failed to get current period interactions",
      data: { count: 0 },
    };
  }
};

/**
 * Retrieves the count of interactions during the previous period
 * Used for comparative analytics between periods
 * 
 * @param {string[]} agentIds - List of agent IDs to count interactions for
 * @param {Date} previousPeriodStart - Start of previous period
 * @param {Date} currentPeriodStart - Start of current period (end of previous)
 * @returns {Promise<CountResponse>} Count of interactions in previous period
 */
export const getPreviousPeriodInteractions = async (
  agentIds: string[],
  previousPeriodStart: Date,
  currentPeriodStart: Date
): Promise<CountResponse> => {
  // Validate required parameters
  if (!agentIds || !Array.isArray(agentIds)) {
    console.error("Invalid or missing agent IDs");
    return {
      success: false,
      error: "Valid agent IDs array is required",
      data: { count: 0 },
    };
  }

  // Early return for empty agent list
  if (agentIds.length === 0) {
    return {
      success: true,
      data: { count: 0 },
    };
  }

  try {
    // Count interactions between previous period start and current period start
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(
        and(
          inArray(actionsTable.agentId, agentIds),
          gte(actionsTable.createdAt, previousPeriodStart),
          lt(actionsTable.createdAt, currentPeriodStart)
        )
      );

    // Validate query result
    if (!result || result.length === 0) {
      return {
        success: true,
        data: { count: 0 },
      };
    }

    return {
      success: true,
      data: { count: result[0].count },
    };
  } catch (error) {
    console.error("Error getting previous period interactions:", error);
    
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "Failed to get previous period interactions",
      data: { count: 0 },
    };
  }
};

/**
 * Retrieves the total count of interactions across all time
 * Used for overall usage metrics
 * 
 * @param {string[]} agentIds - List of agent IDs to count interactions for
 * @returns {Promise<CountResponse>} Total count of interactions
 */
export const getTotalInteractionsAllTime = async (
  agentIds: string[]
): Promise<CountResponse> => {
  // Validate required parameters
  if (!agentIds || !Array.isArray(agentIds)) {
    console.error("Invalid or missing agent IDs");
    return {
      success: false,
      error: "Valid agent IDs array is required",
      data: { count: 0 },
    };
  }

  // Early return for empty agent list
  if (agentIds.length === 0) {
    return {
      success: true,
      data: { count: 0 },
    };
  }

  try {
    // Count all interactions for the specified agents
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(actionsTable)
      .where(inArray(actionsTable.agentId, agentIds));

    // Validate query result
    if (!result || result.length === 0) {
      return {
        success: true,
        data: { count: 0 },
      };
    }

    return {
      success: true,
      data: { count: result[0].count },
    };
  } catch (error) {
    console.error("Error getting total interactions:", error);
    
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "Failed to get total interactions",
      data: { count: 0 },
    };
  }
};

/**
 * Response structure for actions queries
 * @interface ActionsResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} data - Result data container
 * @property {OverviewTypes.RecentActions[]} data.actions - List of recent actions
 */
interface ActionsResponse {
  success: boolean;
  error?: string;
  data: {
    actions: OverviewTypes.RecentActions[];
  };
}

/**
 * Retrieves the most recent actions for a set of agents
 * Used for activity feeds and history displays
 * 
 * @param {string[]} agentIds - List of agent IDs to retrieve actions for
 * @param {number} [limit=4] - Maximum number of actions to return
 * @returns {Promise<ActionsResponse>} List of recent actions
 */
export const getRecentActions = async (
  agentIds: string[],
  limit = 4
): Promise<ActionsResponse> => {
  // Validate required parameters
  if (!agentIds || !Array.isArray(agentIds) || agentIds.length === 0) {
    return {
      success: true,
      data: { actions: [] },
    };
  }

  try {
    // Query recent actions with related agent data
    const actions = await db.query.actionsTable.findMany({
      where: inArray(actionsTable.agentId, agentIds),
      orderBy: desc(actionsTable.createdAt),
      limit,
      with: {
        agent: true,
      },
    });

    return {
      success: true,
      data: { actions },
    };
  } catch (error) {
    console.error("Error retrieving recent actions:", error);
    
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "Failed to retrieve recent actions",
      data: { actions: [] },
    };
  }
};

/**
 * Response structure for reliability metrics
 * @interface ReliabilityMetricsResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} data - Result data container
 * @property {number} data.reliabilityPercentageChange - Change in reliability percentage vs previous period
 * @property {number} data.currentReliability - Current reliability percentage
 */
interface ReliabilityMetricsResponse {
  success: boolean;
  error?: string;
  data: {
    reliabilityPercentageChange: number;
    currentReliability: number;
  };
}

/**
 * Calculates reliability metrics for the system
 * Currently uses simulated data, but can be replaced with actual metrics
 * 
 * @returns {Promise<ReliabilityMetricsResponse>} Reliability metrics and change percentage
 */
export async function calculateReliabilityMetrics(): Promise<ReliabilityMetricsResponse> {
  try {
    // For demo/placeholder purposes, generate reliability between 93-97%
    // In production, this would come from actual monitoring data
    const reliabilityPercentageChange = Math.floor(Math.random() * 5) - 2; // -2 to +2
    const currentReliability = 95 + reliabilityPercentageChange / 10; // Base of 95% with small variation

    return {
      success: true,
      data: {
        reliabilityPercentageChange,
        currentReliability,
      },
    };
  } catch (error) {
    console.error("Error calculating reliability metrics:", error);
    
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "Failed to calculate reliability metrics",
      data: {
        reliabilityPercentageChange: 0,
        currentReliability: 95, // Fallback default
      },
    };
  }
}

/**
 * Calculates the percentage change in agent count between periods
 * Handles edge cases like division by zero
 * 
 * @param {number} totalCount - Current period agent count
 * @param {number} previousPeriodAgentCount - Previous period agent count
 * @returns {Promise<number>} Percentage change value
 */
export async function calculateAgentPercentageChange(
  totalCount: number,
  previousPeriodAgentCount: number
): Promise<number> {
  // Handle case where there were no agents in previous period
  if (previousPeriodAgentCount === 0) {
    return totalCount > 0 ? 100 : 0; // 100% increase if we went from 0 to something
  }

  // Calculate percentage change
  const change = ((totalCount - previousPeriodAgentCount) / previousPeriodAgentCount) * 100;

  // Handle invalid results
  if (!Number.isFinite(change) || Number.isNaN(change)) {
    return totalCount > previousPeriodAgentCount ? 100 : -100;
  }

  // Cap extremely large changes for readability
  const MAX_CHANGE = 1000;
  if (change > MAX_CHANGE) return MAX_CHANGE;
  if (change < -MAX_CHANGE) return -MAX_CHANGE;

  // Round to nearest integer
  return Math.round(change);
}

/**
 * Calculates the percentage change in interaction count between periods
 * Handles edge cases like division by zero
 * 
 * @param {number} currentPeriodInteractions - Current period interaction count
 * @param {number} previousPeriodInteractions - Previous period interaction count
 * @returns {Promise<number>} Percentage change value
 */
export async function calculateInteractionPercentageChange(
  currentPeriodInteractions: number,
  previousPeriodInteractions: number
): Promise<number> {
  // Handle case where there were no interactions in previous period
  if (previousPeriodInteractions === 0) {
    return currentPeriodInteractions > 0 ? 100 : 0; // 100% increase if we went from 0 to something
  }

  // Calculate percentage change
  const change = ((currentPeriodInteractions - previousPeriodInteractions) / previousPeriodInteractions) * 100;

  // Handle invalid results
  if (!Number.isFinite(change) || Number.isNaN(change)) {
    return currentPeriodInteractions > previousPeriodInteractions ? 100 : -100;
  }

  // Cap extremely large changes for readability
  const MAX_CHANGE = 1000;
  if (change > MAX_CHANGE) return MAX_CHANGE;
  if (change < -MAX_CHANGE) return -MAX_CHANGE;

  // Round to nearest integer
  return Math.round(change);
}

/**
 * Interface for action data to be formatted
 * @interface ActionData
 * @property {string} [id] - Action unique identifier
 * @property {string} [agentId] - Associated agent ID
 * @property {Date} [createdAt] - When the action occurred
 * @property {object} [agent] - Agent information
 * @property {string} [agent.name] - Agent name
 * @property {Record<string, unknown>} [data] - Additional action data
 * @property {string} [client] - Client platform
 * @property {string} [type] - Action type
 */
interface ActionData {
  id?: string;
  agentId?: string;
  createdAt?: Date;
  agent?: { 
    name?: string;
  };
  data?: Record<string, unknown>;
  client?: string;
  type?: string;
}

/**
 * Formats raw action data into a standardized recent activity object
 * Handles missing or inconsistent data with fallbacks
 * 
 * @param {ActionData} action - Raw action data from database
 * @returns {Promise<OverviewTypes.RecentActivity>} Formatted activity object
 */
export async function formatRecentActivity(
  action: ActionData
): Promise<OverviewTypes.RecentActivity> {
  // Apply fallbacks for all fields to ensure consistent output
  const actionId = action.id || "unknown-id";
  const agentId = action.agentId || "unknown-id";
  const timestamp = action.createdAt instanceof Date
    ? action.createdAt.toISOString()
    : new Date().toISOString();
  const agentName = action.agent?.name || "Unknown Agent";
  const type = action.type || "unknown";

  // Initialize platform and profile data
  let profileName = "Unknown Profile";
  let platform = "x"; // Default platform

  // Extract data from action.data if available
  if (action.data && typeof action.data === "object") {
    const data = action.data as {
      client?: string;
      username?: string;
      name?: string;
      user?: string;
    };

    // Determine platform (client) with fallbacks
    platform = data.client?.toLowerCase() || 
               action.client?.toLowerCase() || 
               platform;

    // Determine profile name with fallbacks
    profileName = data.username || 
                 data.name || 
                 data.user || 
                 platform || 
                 profileName;
  } else if (action.client) {
    // Fallback if only action.client is available
    platform = action.client.toLowerCase();
    profileName = platform;
  }

  // Return formatted activity object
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

/**
 * Response structure for recent activities
 * @interface RecentActivitiesResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} data - Result data container
 * @property {OverviewTypes.RecentActivity[]} data.recentActivities - List of formatted activities
 */
interface RecentActivitiesResponse {
  success: boolean;
  error?: string;
  data: {
    recentActivities: OverviewTypes.RecentActivity[];
  };
}

/**
 * Retrieves and formats recent activities for a set of agents
 * Used for activity feeds and history timelines
 * 
 * @param {string[]} agentIds - List of agent IDs to retrieve activities for
 * @param {number} [limit=4] - Maximum number of activities to return
 * @returns {Promise<RecentActivitiesResponse>} List of formatted recent activities
 */
export const getRecentActivities = async (
  agentIds: string[],
  limit = 4
): Promise<RecentActivitiesResponse> => {
  // Validate required parameters
  if (!agentIds || !Array.isArray(agentIds) || agentIds.length === 0) {
    return {
      success: true,
      data: { recentActivities: [] },
    };
  }

  try {
    // Retrieve recent actions with related agent data
    const recentActions = await db.query.actionsTable.findMany({
      where: inArray(actionsTable.agentId, agentIds),
      orderBy: desc(actionsTable.createdAt),
      limit,
      with: { agent: true },
    });

    // Return early if no activities found
    if (!recentActions || recentActions.length === 0) {
      return {
        success: true,
        data: { recentActivities: [] },
      };
    }

    // Format each activity with consistent structure
    const formattedActivities = await Promise.all(
      recentActions.map(action => formatRecentActivity(action))
    );

    return {
      success: true,
      data: { recentActivities: formattedActivities },
    };
  } catch (error) {
    console.error("Error retrieving recent activities:", error);
    
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "Failed to retrieve recent activities",
      data: { recentActivities: [] },
    };
  }
};
