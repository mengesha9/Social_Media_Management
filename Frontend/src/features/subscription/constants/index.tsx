export const plansCatalog: Record<PlanName, Plan> = {
  free: {
    name: "free",
  },
  basic: {
    name: "basic",
    cycle: "hourly",
    maxAgents: 1,
    maxWeeklyHours: 40,
  },
  growth: {
    name: "growth",
    cycle: "monthly",
    maxAgents: 10,
  },
}

export type PlanName = "free" | "basic" | "growth"

export type Plan = {
  name: PlanName
  cycle?: string
  maxAgents?: number
  maxWeeklyHours?: number
}
