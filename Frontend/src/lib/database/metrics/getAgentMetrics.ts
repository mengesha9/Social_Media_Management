import { db } from "@/db"
import { agentMetricsTable } from "@/db/schema"
import { and, desc, eq, sql, sum } from "drizzle-orm"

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
  changePercentage?: T extends (keyof AllColumns)[]
    ? Record<T[number], number>
    : Record<keyof AllColumns, number>
  currentSum?: T extends (keyof AllColumns)[]
    ? Record<T[number], number>
    : Record<keyof AllColumns, number>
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

    if (options.includeCurrentSum) {
      const currentSum = await db.query.agentMetricsTable.findMany({
        where: eq(agentMetricsTable.agentId, agentId),
        orderBy: desc(agentMetricsTable.time),
        limit: 1,
        columns: options.columns
          ? Object.fromEntries(
              [...options.columns, "time"].map((col) => [col, true])
            )
          : undefined,
      })
    }

    let currentSum: any
    let changePercentage: any

    // If includeChangePercentage is true, get previous period metrics and calculate change
    if (options.includeChangePercentage || options.includeCurrentSum) {
      const data = await getChangePercentage(agentId, metrics, options)
      currentSum = data.currentSum
      changePercentage = data.changePercentage
    }
    return {
      data: metrics as PickedColumns<T>[],
      changePercentage: changePercentage,
      currentSum: currentSum,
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
      acc[key] =
        ((currentPeriodMetricsSums[key] - previousPeriodMetricsSums[key]) /
          previousPeriodMetricsSums[key]) *
        100
      return acc
    },
    {} as Record<string, number>
  )

  return { changePercentage, currentSum: currentPeriodMetricsSums }
}
