"use client"

import AnalyticsCardChart from "@/components/agents/analytics/metrics-components/analytics-card-chart"
import {
  ArrowPathIcon,
  ChatBubbleBottomCenterTextIcon,
  HeartIcon,
} from "@heroicons/react/24/outline"
import { useState } from "react"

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
}: {
  data: {
    time: Date
    repliesSentCount: number
    postsSentCount: number
    likesReceivedCount: number
    repostsReceivedCount: number
    repliesReceivedCount: number
  }[]
  changePercentage: {
    repliesSentCount: number
    postsSentCount: number
    likesReceivedCount: number
    repostsReceivedCount: number
    repliesReceivedCount: number
  }
  currentSum: {
    repliesSentCount: number
    postsSentCount: number
    likesReceivedCount: number
    repostsReceivedCount: number
    repliesReceivedCount: number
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
          currentSum={currentSum.repliesSentCount}
          color={changePercentage.repliesSentCount > 0 ? "#17B26A" : "#F04438"}
          changePercentage={changePercentage.repliesSentCount}
        />
        <AnalyticsCardChart
          title="Total posts"
          data={postsData}
          currentSum={currentSum.postsSentCount}
          color={changePercentage.postsSentCount > 0 ? "#17B26A" : "#F04438"}
          changePercentage={changePercentage.postsSentCount}
        />
        <EngagementRateChartSelectorWrapper
          data={data}
          changePercentage={changePercentage}
          currentSum={currentSum}
        />
      </div>
    </div>
  )
}

const EngagementRateChartSelectorWrapper = ({
  data,
  changePercentage,
  currentSum,
}: {
  data: {
    time: Date
    repliesSentCount: number
    postsSentCount: number
    likesReceivedCount: number
    repostsReceivedCount: number
    repliesReceivedCount: number
  }[]
  changePercentage: {
    likesReceivedCount: number
    repostsReceivedCount: number
    repliesReceivedCount: number
  }
  currentSum: {
    likesReceivedCount: number
    repostsReceivedCount: number
    repliesReceivedCount: number
  }
}) => {
  const [selectedEngagementRate, setSelectedEngagementRate] =
    useState<EngagementMetricType>("likesReceivedCount")

  const chartData = data.map((metric) => ({
    time: metric.time,
    value: metric[selectedEngagementRate],
  }))

  // Get the current value safely, using the passed currentSum if data is empty
  const currentValue: number =
    data.length > 0
      ? data[data.length - 1][selectedEngagementRate]
      : currentSum[selectedEngagementRate]

  const selectorValues: SelectorValue[] = [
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
  ]

  return (
    <AnalyticsCardChart
      changePercentage={changePercentage[selectedEngagementRate]}
      currentSum={currentValue}
      title="Engagement"
      selectorValues={selectorValues}
      onSelectorChange={(value: string) =>
        setSelectedEngagementRate(value as EngagementMetricType)
      }
      selectorValue={selectedEngagementRate}
      color={
        changePercentage[selectedEngagementRate] > 0 ? "#17B26A" : "#F04438"
      }
      data={chartData}
    />
  )
}
