"use client"

import AnalyticsCardChart from "@/components/agents/analytics/metrics-components/analytics-card-chart"

export default function MetricsChartsClient({
  data,
  changePercentage,
}: {
  data: {
    time: Date
    repliesSentCount: number
    postsSentCount: number
  }[]
  changePercentage: {
    repliesSentCount: number
    postsSentCount: number
  }
}) {
  const repliesData = data.map((metric) => ({
    time: metric.time,
    value: metric.repliesSentCount,
  }))
  const postsData = data.map((metric) => ({
    time: metric.time,
    value: metric.postsSentCount,
  }))

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-4">
        <AnalyticsCardChart
          title="Total replies"
          data={repliesData}
          color={changePercentage.repliesSentCount > 0 ? "#17B26A" : "#F04438"}
          changePercentage={changePercentage.repliesSentCount}
        />
        <AnalyticsCardChart
          title="Total posts"
          data={postsData}
          color={changePercentage.postsSentCount > 0 ? "#17B26A" : "#F04438"}
          changePercentage={changePercentage.postsSentCount}
        />
        <AnalyticsCardChart title="Engagement rate" />
      </div>
    </div>
  )
}
