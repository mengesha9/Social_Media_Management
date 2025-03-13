import { getAgentMetrics } from "@/lib/database/metrics/getAgentMetrics"
import MetricsChartsClient from "./metrics-charts-client"
import { Skeleton } from "@/components/ui/skeleton"

export default async function MetricsCharts({ id }: { id: string }) {
  const { data, error } = await getAgentMetrics(id)

  if (error || !data) {
    // If no data, use the client component with empty arrays
    // The client component will generate fake data
    return (
      <MetricsChartsClient
        data={[]}
        changePercentage={{} as any}
        currentSum={{} as any}
        topTweets={[]}
      />
    )
  }

  const { metrics, changePercentage, currentSum } = data

  if (!metrics || !changePercentage || !currentSum || metrics.length === 0) {
    return (
      <MetricsChartsClient
        data={[]}
        changePercentage={{} as any}
        currentSum={{} as any}
        topTweets={[]}
      />
    )
  }

  return (
    <MetricsChartsClient
      data={metrics}
      changePercentage={changePercentage}
      currentSum={currentSum}
      topTweets={[]}
    />
  )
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
