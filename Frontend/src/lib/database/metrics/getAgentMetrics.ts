import { db } from "@/db"
import { agentMetricsTable } from "@/db/schema"
import { desc, eq } from "drizzle-orm"

type AllColumns = typeof agentMetricsTable._.columns
type PickedColumns<T extends (keyof AllColumns)[] | undefined> =
  T extends (keyof AllColumns)[]
    ? Pick<typeof agentMetricsTable.$inferSelect, T[number] | "time">
    : typeof agentMetricsTable.$inferSelect

export async function getAgentMetrics<
  T extends
    | (keyof typeof agentMetricsTable._.columns)[]
    | undefined = undefined,
>(
  agentId: string,
  options: {
    limit?: number
    offset?: number
    includeChangePercentage?: boolean
    includeCurrentSum?: boolean
    timePeriod?: "hour" | "6hour" | "day" | "week" // is like how long each datapoint spans, so "hour" is the actions over 1 hour
    columns?: T
  } = {
    limit: 100,
    offset: 0,
    includeChangePercentage: false,
    includeCurrentSum: false,
    timePeriod: "hour",
    columns: undefined,
  }
): Promise<{
  data: PickedColumns<T>[] | null
  changePercentage?: Record<string, number>
  currentSum?: Record<string, number>
}> {
  try {
    // Get current period metrics
    const metrics = (await db.query.agentMetricsTable.findMany({
      where: eq(agentMetricsTable.agentId, agentId),
      orderBy: desc(agentMetricsTable.time),
      limit: options.limit,
      offset: options.offset,
      columns: options.columns
        ? Object.fromEntries(
            [...options.columns, "time"].map((col) => [col, true])
          )
        : undefined,
    })) as PickedColumns<T>[]

    let currentSum: Record<string, number> | undefined
    let changePercentage: Record<string, number> | undefined

    // If includeCurrentSum is true or includeChangePercentage is true, calculate the data
    if (options.includeChangePercentage || options.includeCurrentSum) {
      const data = await getChangePercentage(agentId, metrics, options)
      currentSum = data.currentSum
      changePercentage = data.changePercentage
    }

    return {
      data: metrics as PickedColumns<T>[],
      changePercentage,
      currentSum,
    }
  } catch (error) {
    console.error(error)
    return { data: null }
  }
}

async function getChangePercentage<
  T extends
    | (keyof typeof agentMetricsTable._.columns)[]
    | undefined = undefined,
>(
  agentId: string,
  currentPeriodMetrics: PickedColumns<T>[],
  options: {
    limit?: number
    offset?: number
    includeChangePercentage?: boolean
    timePeriod?: "hour" | "6hour" | "day" | "week"
    columns?: T
  } = {
    limit: 100,
    offset: 0,
    includeChangePercentage: false,
    timePeriod: "hour",
    columns: undefined,
  }
) {
  const previousPeriodMetrics = await db.query.agentMetricsTable.findMany({
    where: eq(agentMetricsTable.agentId, agentId),
    orderBy: desc(agentMetricsTable.time),
    limit: options.limit,
    offset: (options.offset || 0) + (options.limit || 100),
    columns: options.columns
      ? Object.fromEntries([...options.columns].map((col) => [col, true]))
      : undefined,
  })

  const previousPeriodMetricsSums = previousPeriodMetrics.reduce(
    (acc: Record<string, number>, curr) => {
      Object.keys(curr).forEach((key) => {
        if (typeof curr[key as keyof typeof curr] === "number") {
          acc[key] =
            (acc[key] || 0) + (curr[key as keyof typeof curr] as number)
        }
      })
      return acc
    },
    {}
  )

  const currentPeriodMetricsSums = currentPeriodMetrics.reduce(
    (acc: Record<string, number>, curr) => {
      Object.keys(curr).forEach((key) => {
        if (typeof curr[key as keyof typeof curr] === "number") {
          acc[key] =
            (acc[key] || 0) + (curr[key as keyof typeof curr] as number)
        }
      })
      return acc
    },
    {}
  )

  const changePercentage = Object.keys(currentPeriodMetricsSums).reduce(
    (acc, key) => {
      // Handle the case where the previous value might be undefined or zero
      const prevValue = previousPeriodMetricsSums[key] || 0
      const currValue = currentPeriodMetricsSums[key] || 0

      // Avoid division by zero
      acc[key] =
        prevValue === 0
          ? currValue > 0
            ? 100
            : 0 // If current value exists but previous doesn't, it's a 100% increase
          : ((currValue - prevValue) / prevValue) * 100

      return acc
    },
    {} as Record<string, number>
  )

  return { changePercentage, currentSum: currentPeriodMetricsSums }
}
