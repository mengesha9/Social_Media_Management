"use client"

import AnalyticsCardChart from "@/components/agents/analytics/metrics-components/analytics-card-chart"
import {
  AgentMetricsRow,
  ChangePercentage,
  CurrentSum,
} from "@/lib/database/metrics/getAgentMetrics"
import {
  ArrowPathIcon,
  ChatBubbleBottomCenterTextIcon,
  HeartIcon,
} from "@heroicons/react/24/outline"
import { useState } from "react"
import TopTweetsCard from "./top-tweets-card"

export default function MetricsChartsClient({
  data,
  changePercentage,
  currentSum,
  topTweets,
}: {
  data: AgentMetricsRow[]
  changePercentage: ChangePercentage
  currentSum: CurrentSum
  topTweets: string[]
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-4">
        <TopTweetsCard topTweets={topTweets} />
        <SelectableChartWrapper
          data={data}
          changePercentage={changePercentage}
          currentSum={currentSum}
        />
      </div>
    </div>
  )
}

const chartOptions = [
  {
    label: "Likes",
    value: "likesReceivedCount",
    icon: <HeartIcon className="h-4 w-4" />,
  },
  {
    label: "Reposts",
    value: "repostsReceivedCount",
    icon: <ArrowPathIcon className="h-4 w-4" />,
  },
  {
    label: "Replies",
    value: "repliesReceivedCount",
    icon: <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />,
  },
] as {
  label: string
  value: keyof Omit<AgentMetricsRow, "agentId" | "client" | "time">
  icon: React.ReactNode
}[]

const SelectableChartWrapper = ({
  data,
  changePercentage,
  currentSum,
}: {
  data: AgentMetricsRow[]
  changePercentage: ChangePercentage
  currentSum: CurrentSum
}) => {
  const [selectedChart, setSelectedChart] = useState(chartOptions[0].value)

  const chartData = data.map((metric) => ({
    time: metric.time,
    value: metric[selectedChart],
  }))

  return (
    <AnalyticsCardChart
      changePercentage={changePercentage[selectedChart]}
      currentSum={data[data.length - 1][selectedChart]}
      title="Engagement"
      selectorValues={chartOptions}
      onSelectorChange={(value) => setSelectedChart(value as any)}
      selectorValue={selectedChart}
      color={changePercentage[selectedChart] > 0 ? "#17B26A" : "#F04438"}
      data={chartData}
    />
  )
}
