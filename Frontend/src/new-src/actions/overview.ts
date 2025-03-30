"use server"

import { DashboardMetrics } from "./types/overview"

export const getDashboardMetrics = async (): Promise<DashboardMetrics> => {
  console.log("getting dashboard metrics")
  return {
    agents: [],
    agentsRateChange: 5.4, // percentage
    agentsRateChangeStatus: "positive",
    totalInteractions: 32,
    interactionRateChange: 5.4, // percentage
    rateChangeStatus: "positive",
    uptimePercentage: 99.8,
    uptimeRateChange: 0.2, // percentage
    uptimeRateChangeStatus: "negative",
  }
}
