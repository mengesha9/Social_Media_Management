/**
 * Overview Types Module
 * 
 * Defines type definitions related to dashboard metrics and activity monitoring.
 * These types support the overview/dashboard features of the application,
 * providing structures for performance metrics and user activity tracking.
 */

import { actionsTable } from "@/new-src/db/schema"
import { InferSelectModel } from "drizzle-orm"

/**
 * Dashboard Metrics Type
 * 
 * Comprehensive metrics displayed on the user dashboard.
 * Tracks agent count, interaction volume, and system reliability,
 * including period-over-period rate changes and directional status.
 * 
 * @property {number} totalAgents - Total number of configured agents
 * @property {number} agentsRateChange - Percentage change in agent count vs previous period
 * @property {"positive"|"negative"} agentsRateChangeStatus - Direction of agent count change
 * @property {number} totalInteractions - Total number of agent interactions
 * @property {number} interactionRateChange - Percentage change in interactions vs previous period
 * @property {"positive"|"negative"} rateChangeStatus - Direction of interaction count change
 * @property {number} uptimePercentage - System uptime percentage (0-100)
 * @property {number} uptimeRateChange - Percentage change in uptime vs previous period
 * @property {"positive"|"negative"} uptimeRateChangeStatus - Direction of uptime change
 */
export type DashboardMetrics = {
  totalAgents: number
  agentsRateChange: number
  agentsRateChangeStatus: "positive" | "negative"
  totalInteractions: number
  interactionRateChange: number
  rateChangeStatus: "positive" | "negative"
  uptimePercentage: number
  uptimeRateChange: number
  uptimeRateChangeStatus: "positive" | "negative"
}

/**
 * Recent Activity Type
 * 
 * Represents a standardized agent activity entry for display in activity feeds.
 * Normalizes different activity types across platforms into a consistent format.
 * 
 * @property {string} actionId - Unique identifier for the activity
 * @property {string} agentId - ID of the agent that performed the activity
 * @property {string} timestamp - ISO timestamp of when the activity occurred
 * @property {string} agentName - Display name of the agent
 * @property {string} profile - User/profile the activity was performed for/with
 * @property {string} [type] - Optional activity type identifier
 * @property {string} [platform] - Optional platform where activity occurred
 */
export type RecentActivity = {
  actionId: string
  agentId: string
  timestamp: string
  agentName: string
  profile: string
  type?: string
  platform?: string
}

/**
 * Recent Actions Type
 * 
 * Raw database model for agent actions as stored in the database.
 * Uses Drizzle ORM's type inference to automatically generate the type
 * based on the database schema definition.
 * 
 * This represents the raw data before formatting for display.
 */
export type RecentActions = InferSelectModel<typeof actionsTable>
