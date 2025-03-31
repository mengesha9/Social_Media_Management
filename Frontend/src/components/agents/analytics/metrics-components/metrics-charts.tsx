import { getAgentMetrics } from "@/lib/database/metrics/getAgentMetrics"
import MetricsChartsClient from "./metrics-charts-client"
import { Skeleton } from "@/components/ui/skeleton"

interface ChangePercentage {
  repliesSentCount: number
  postsSentCount: number
  likesReceivedCount: number
  repostsReceivedCount: number
  repliesReceivedCount: number
}

interface CurrentSum {
  repliesSentCount: number
  postsSentCount: number
  likesReceivedCount: number
  repostsReceivedCount: number
  repliesReceivedCount: number
}

export default async function MetricsCharts({ id }: { id: string }) {
  try {
    const { data, changePercentage, currentSum } = await getAgentMetrics(id, {
      columns: [
        "repliesSentCount",
        "postsSentCount",
        "likesReceivedCount",
        "repostsReceivedCount",
        "repliesReceivedCount",
      ],
      timePeriod: "hour",
      limit: 24,
      includeChangePercentage: true,
      includeCurrentSum: true,
    })

    console.log(data, changePercentage, currentSum)

    if (!data || !changePercentage || !currentSum) {
      // If no data, use the client component with empty arrays
      // The client component will generate fake data
      return (
        <MetricsChartsClient
          data={[]}
          changePercentage={{} as ChangePercentage}
          currentSum={{} as CurrentSum}
        />
      )
    }

    return (
      <MetricsChartsClient
        data={data.reverse()}
        changePercentage={changePercentage as unknown as ChangePercentage}
        currentSum={currentSum as unknown as CurrentSum}
      />
    )
  } catch (error) {
    console.error("Error fetching metrics:", error)
    // On error, use the client component with empty arrays
    // The client component will generate fake data
    return (
      <MetricsChartsClient
        data={[]}
        changePercentage={{} as ChangePercentage}
        currentSum={{} as CurrentSum}
      />
    )
  }
}

export const MetricsChartsSkeleton = () => {
  return (
    <div className="grid grid-cols-3 gap-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="bg-gray-50 border border-gray-200 rounded-lg">
          <div className="px-4 py-2">
            <Skeleton className="h-6 w-24"></Skeleton>
          </div>
          <div className="bg-background relative h-40 rounded-lg border-t border-gray-200 px-4 py-3">
            <div className="flex ems-center gap-2">
              <Skeleton className="h-9 w-24"></Skeleton>
              <Skeleton className="h-5 w-24"></Skeleton>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
