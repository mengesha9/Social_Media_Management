"use client"
import { platformFeed } from "@/constants/analytics/platform-feed-data"
import AnalyticsActivity from "@/features/analytics-v2/sections/analytics-activity"
import AnalyticsHeader from "@/features/analytics-v2/sections/analytics-header"
import AnalyticsMetrics from "@/features/analytics-v2/sections/analytics-metrics"
import { Suspense, useState } from "react"

export type FeedItemType = "post" | "comment" | "interaction-like" | "interaction-retweet"

export type PostContent = {
  username?: string
  content: string
  createdAt: string
  updatedAt: string
}

export type FeedItem = {
  type: FeedItemType
  pending: boolean
  post: PostContent
  comment?: PostContent
  createdAt: string
  updatedAt: string
}

export type TimeFilter = "7day" | "14day" | "30day"

export default function AnalyticsContent() {
  const feed = platformFeed

  console.log("Feed: ", feed)

  return (
    <Suspense fallback={<Skeleton />}>
      <Content feed={feed} />
    </Suspense>
  )
}

function Skeleton() {
  return <div>Loading...</div>
}

function Content({ feed }: { feed: FeedItem[] }) {
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("7day")

  return (
    <div className="flex flex-col gap-8">
      <AnalyticsHeader />
      <div className="flex justify-end mb-4">
        <div className="flex gap-2 bg-gray-100 p-1 rounded-md">
          <button
            onClick={() => setTimeFilter("7day")}
            className={`px-3 py-1 rounded text-sm ${
              timeFilter === "7day" ? "bg-white shadow-sm" : "text-gray-600"
            }`}
          >
            7 Days
          </button>
          <button
            onClick={() => setTimeFilter("14day")}
            className={`px-3 py-1 rounded text-sm ${
              timeFilter === "14day" ? "bg-white shadow-sm" : "text-gray-600"
            }`}
          >
            14 Days
          </button>
          <button
            onClick={() => setTimeFilter("30day")}
            className={`px-3 py-1 rounded text-sm ${
              timeFilter === "30day" ? "bg-white shadow-sm" : "text-gray-600"
            }`}
          >
            30 Days
          </button>
        </div>
      </div>
      <AnalyticsMetrics timeFilter={timeFilter} />
      <AnalyticsActivity feed={feed} />
    </div>
  )
}
