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
  DocumentTextIcon,
  HeartIcon,
} from "@heroicons/react/24/outline"
import { useState } from "react"
import TopTweetsCard from "./top-tweets-card"
import { AgentTopTweetsRow } from "@/lib/database/metrics/getAgentTopTweets"

type EngagementMetricType =
  | "likesReceivedCount"
  | "repostsReceivedCount"
  | "repliesReceivedCount"

type SelectorValue = {
  label: string
  value: EngagementMetricType
  icon: React.ReactNode
}

export default function MetricsChartsClient({
  data,
  changePercentage,
  currentSum,
  topTweets,
}: {
  data: AgentMetricsRow[]
  changePercentage: ChangePercentage
  currentSum: CurrentSum
  topTweets: AgentTopTweetsRow[]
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
    label: "Likes Received",
    value: "likesReceivedCount",
    icon: <HeartIcon className="h-4 w-4" />,
  },
  {
    label: "Reposts Received",
    value: "repostsReceivedCount",
    icon: <ArrowPathIcon className="h-4 w-4" />,
  },
  {
    label: "Replies Received",
    value: "repliesReceivedCount",
    icon: <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />,
  },
  {
    label: "Posts Created",
    value: "postsSentCount",
    icon: <DocumentTextIcon className="h-4 w-4" />,
  },
  {
    label: "Likes Sent",
    value: "likesSentCount",
    icon: <HeartIcon className="h-4 w-4" />,
  },
  {
    label: "Reposts Sent",
    value: "repostsSentCount",
    icon: <ArrowPathIcon className="h-4 w-4" />,
  },
  {
    label: "Replies Sent",
    value: "repliesSentCount",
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
  // const [selectedPeriod, setSelectedPeriod] = useState<
  //   "24h" | "7d" | "30d" | "1y"
  // >("24h")

  const chartData = data.map((metric) => ({
    time: metric.time,
    value: metric[selectedChart],
  }))

  return (
    <AnalyticsCardChart
      changePercentage={changePercentage[selectedChart]}
      currentSum={data.length > 3 ? data[data.length - 1][selectedChart] : 0}
      title="Engagement"
      selectorValues={chartOptions}
      onSelectorChange={(value) => setSelectedChart(value as any)}
      // period={selectedPeriod}
      // onPeriodChange={(value) => setSelectedPeriod(value as any)}
      selectorValue={selectedChart}
      color={changePercentage[selectedChart] < 0 ? "#F04438" : "#17B26A"}
      data={chartData}
    />
  )
}
