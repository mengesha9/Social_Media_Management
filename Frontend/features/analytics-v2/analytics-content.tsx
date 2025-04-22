import { platformFeed } from "@/constants/analytics/platform-feed-data"
import AnalyticsActivity from "@/features/analytics-v2/sections/analytics-activity"
import AnalyticsHeader from "@/features/analytics-v2/sections/analytics-header"
import AnalyticsMetrics from "@/features/analytics-v2/sections/analytics-metrics"
import { Suspense } from "react"

export type FeedItemType = "post" | "comment" | "interaction-like" | "interaction-retweet"

export type PostContent = {
  username?: string
  content: string
  likes?: number
  comments?: number
  retweets?: number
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
  return (
    <div className="flex flex-col gap-8">
      <AnalyticsHeader />
      <AnalyticsMetrics />
      <AnalyticsActivity feed={feed} />
    </div>
  )
}
