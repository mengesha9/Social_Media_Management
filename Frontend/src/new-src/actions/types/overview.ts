import { Agent } from "./agent"

export type DashboardMetrics = {
  agents: Agent[]
  agentsRateChange: number
  agentsRateChangeStatus: "positive" | "negative"
  totalInteractions: number
  interactionRateChange: number
  rateChangeStatus: "positive" | "negative"
  uptimePercentage: number
  uptimeRateChange: number
  uptimeRateChangeStatus: "positive" | "negative"
}
