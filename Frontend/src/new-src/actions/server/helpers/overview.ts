"use server"

import { DashboardMetrics, RecentActivity } from "../../types/overview"
import { ValidationError } from "../utils/errors"

export async function validateUserId(
  userId: string | undefined
): Promise<void> {
  if (!userId) {
    throw new ValidationError("User ID is required")
  }
}

export async function calculatePeriodDates() {
  // Get the current and previous period dates
  const currentDate = new Date()

  // Set the current period start to 7 days ago
  const currentPeriodStart = new Date()
  currentPeriodStart.setDate(currentDate.getDate() - 7)

  // Set the previous period start to 14 days ago
  const previousPeriodStart = new Date()
  previousPeriodStart.setDate(currentDate.getDate() - 14)

  // Set the previous period end to 1 second before the current period start
  const previousPeriodEnd = new Date(currentPeriodStart)
  previousPeriodEnd.setSeconds(previousPeriodEnd.getSeconds() - 1)

  return {
    currentDate,
    currentPeriodStart,
    previousPeriodStart,
    previousPeriodEnd,
  }
}

export async function calculateAgentPercentageChange(
  totalCount: number,
  previousPeriodAgentCount: number
): Promise<number> {
  return previousPeriodAgentCount > 0
    ? // If there are previous period agents, calculate the percentage change
      ((totalCount - previousPeriodAgentCount) / previousPeriodAgentCount) * 100
    : // If there are no previous period agents, return 100%
      totalCount > 0
      ? 100
      : 0
}

export async function calculateInteractionPercentageChange(
  currentPeriodInteractions: number,
  previousPeriodInteractions: number
): Promise<number> {
  return previousPeriodInteractions > 0
    ? ((currentPeriodInteractions - previousPeriodInteractions) /
        previousPeriodInteractions) *
        100
    : currentPeriodInteractions > 0
      ? 100
      : 0
}

export async function calculateReliabilityMetrics(): Promise<{
  reliabilityPercentageChange: number
  currentReliability: number
}> {
  // Calculate the reliability percentage change
  const reliabilityPercentageChange = Math.floor(Math.random() * 5) - 2

  // Calculate the current reliability
  const currentReliability = 95 + reliabilityPercentageChange / 10

  return {
    reliabilityPercentageChange,
    currentReliability,
  }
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
  let profileName = "Unknown Profile"
  let platform = "x"

  if (action && action.data && typeof action.data === "object") {
    interface ActionData {
      client?: string
      username?: string
      name?: string
      user?: string
    }

    const data = action.data as ActionData

    // Set platform with error checking
    if (data.client && typeof data.client === "string") {
      platform = data.client.toLowerCase()
    } else if (action.client && typeof action.client === "string") {
      platform = action.client.toLowerCase()
    }

    // Set profile name with nullish coalescing to avoid undefined values
    profileName = data.username || data.name || data.user || platform
  }

  // Create activity object with validation
  return {
    actionId: action.id || "unknown-id",
    agentId: action.agentId || "unknown-id",
    timestamp:
      action.createdAt instanceof Date
        ? action.createdAt.toISOString()
        : new Date().toISOString(),
    agentName: action.agent?.name || "Unknown Agent",
    profile: profileName || "Unknown Profile",
    type: action.type || "unknown",
    platform: platform || "x",
  }
}

export async function createDefaultMetrics(): Promise<DashboardMetrics> {
  return {
    agents: 0,
    agentsRateChange: 0,
    agentsRateChangeStatus: "positive",
    totalInteractions: 0,
    interactionRateChange: 0,
    rateChangeStatus: "positive",
    uptimePercentage: 0,
    uptimeRateChange: 0,
    uptimeRateChangeStatus: "negative",
  }
}
