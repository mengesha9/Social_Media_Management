import AnalyticsActivity from "@/features/analytics-v2/sections/analytics-activity"
import AnalyticsHeader from "@/features/analytics-v2/sections/analytics-header"
import { Suspense } from "react"

export type PostContent = {
  type: "post" | "comment"
  username?: string
  content: string
  likes?: number
  comments?: number
  retweets?: number
}

export default function AnalyticsContent() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Content />
    </Suspense>
  )
}

function Skeleton() {
  return <div>Loading...</div>
}

function Content() {
  return (
    <div className="flex flex-col gap-8">
      <AnalyticsHeader />
      <AnalyticsActivity />
    </div>
  )
}
