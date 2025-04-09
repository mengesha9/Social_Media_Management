import React, { Suspense } from "react"
import { getAgentTopTweets } from "@/fetches/agent/getAgentTopTweets"
import { getAgentMetrics } from "@/fetches/agent/getAgentMetrics"
import TopTweetsCard from "./top-tweets-card"
import AnalyticsCardChart from "./analytics-chart-card"
import MetricsChartSkeleton from "./metrics-chart-skeleton"

export default function MetricsCharts({ agentId }: { agentId: string }) {
  return (
    <Suspense fallback={<MetricsChartSkeleton />}>
      <MetricsChartsInner agentId={agentId} />
    </Suspense>
  )
}

async function MetricsChartsInner({ agentId }: { agentId: string }) {
  const [metrics, topTweets] = await Promise.all([
    getAgentMetrics(agentId),
    getAgentTopTweets(agentId),
  ])

  if (metrics.error || !metrics.data) {
    return <div>Error: {metrics.error}</div>
  }

  if (topTweets.error || !topTweets.data) {
    return <div>Error: {topTweets.error}</div>
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-4">
        <TopTweetsCard data={topTweets.data} />
        <AnalyticsCardChart data={metrics.data} />
      </div>
    </div>
  )
}
