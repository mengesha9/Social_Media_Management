"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useMemo, useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import AnalyticsChart from "./analytics-chart"

type TimeRange = "1week" | "2weeks" | "1month"

export default function AgentAnalytics() {
  const { chartData } = useAgentAnalytics()
  const [timeRange, setTimeRange] = useState<TimeRange>("1week")

  const filteredData = useMemo(() => {
    if (chartData.length === 0) return []

    const now = new Date()
    const cutoffDate = new Date()

    switch (timeRange) {
      case "1week":
        cutoffDate.setDate(now.getDate() - 7)
        break
      case "2weeks":
        cutoffDate.setDate(now.getDate() - 14)
        break
      case "1month":
        cutoffDate.setDate(now.getDate() - 28)
        break
    }

    return chartData.filter((row) => new Date(row.time) >= cutoffDate)
  }, [chartData, timeRange])

  const chartDataSets = useMemo(() => {
    return {
      followers: filteredData.map((row) => ({
        time: new Date(row.time),
        value: row.followerCount,
      })),
      likes: filteredData.map((row) => ({
        time: new Date(row.time),
        value: row.likesSentCount,
      })),
      posts: filteredData.map((row) => ({
        time: new Date(row.time),
        value: row.postsSentCount,
      })),
      replies: filteredData.map((row) => ({
        time: new Date(row.time),
        value: row.repliesSentCount,
      })),
      reposts: filteredData.map((row) => ({
        time: new Date(row.time),
        value: row.repostsSentCount,
      })),
      quotes: filteredData.map((row) => ({
        time: new Date(row.time),
        value: row.quotesSentCount,
      })),
    }
  }, [filteredData])

  if (chartData.length < 4) {
    return (
      <div className="flex min-h-[500px] flex-col items-center justify-center p-8">
        <div className="max-w-md space-y-4 text-center">
          <div className="bg-muted mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full">
            <svg
              className="text-muted-foreground h-10 w-10"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
              />
            </svg>
          </div>
          <h3 className="text-xl font-semibold">Not enough data yet</h3>
          <p className="text-muted-foreground">
            We're still collecting analytics data for your agent.
          </p>
          <p className="text-muted-foreground text-sm">
            Check back in 1-2 days to see detailed insights about your agent's performance,
            including follower growth, engagement metrics, and activity trends.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 p-2 sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col">
          <h2 className="text-lg font-medium sm:text-xl">Agent Analytics</h2>
          <p className="text-muted-foreground text-xs sm:text-sm">
            Analytics are updated every 6 hours.
          </p>
        </div>
        <Select value={timeRange} onValueChange={(value) => setTimeRange(value as TimeRange)}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Select time range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1week">Last 7 days</SelectItem>
            <SelectItem value="2weeks">Last 14 days</SelectItem>
            <SelectItem value="1month">Last 28 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-3 sm:gap-4">
        {/* Follower count - spans full width */}
        <AnalyticsChart
          title="Followers"
          description="Total follower count over time"
          data={chartDataSets.followers}
          color="#8b5cf6"
          className="col-span-full"
        />

        {/* Other metrics in grid - single column on mobile */}
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          <AnalyticsChart
            title="Posts Sent"
            description="Number of posts created"
            data={chartDataSets.posts}
            color="#10b981"
          />

          <AnalyticsChart
            title="Replies Sent"
            description="Number of replies sent"
            data={chartDataSets.replies}
            color="#3b82f6"
          />

          <AnalyticsChart
            title="Likes Sent"
            description="Number of likes given"
            data={chartDataSets.likes}
            color="#f59e0b"
          />

          <AnalyticsChart
            title="Reposts Sent"
            description="Number of reposts made"
            data={chartDataSets.reposts}
            color="#ef4444"
          />

          <AnalyticsChart
            title="Quotes Sent"
            description="Number of quote posts"
            data={chartDataSets.quotes}
            color="#06b6d4"
          />
        </div>
      </div>
    </div>
  )
}
