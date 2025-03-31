export type DashboardMetrics = {
  agents: number
  agentsRateChange: number
  agentsRateChangeStatus: "positive" | "negative"
  totalInteractions: number
  interactionRateChange: number
  rateChangeStatus: "positive" | "negative"
  uptimePercentage: number
  uptimeRateChange: number
  uptimeRateChangeStatus: "positive" | "negative"
}

export type RecentActivity = {
  actionId: string
  agentId: string
  timestamp: string
  agentName: string
  profile: string
  type?: string
  platform?: string
}
