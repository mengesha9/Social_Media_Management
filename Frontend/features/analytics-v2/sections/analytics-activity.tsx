"use client"

import { Button } from "@/components/ui/button"
import { useAgentAnalytics } from "@/context/analytics-provider"
import AnalyticsBodyFeed from "@/features/analytics-v2/body/analytics-body-feed"
import AnalyticsBodySettings from "@/features/analytics-v2/body/analytics-body-settings"
import { cn } from "@/utils/ui/utils"
import { ArrowDownUp, Filter } from "lucide-react"
import { useState } from "react"
import { FeedAction } from "../analytics-page"

type Content = "all" | "posts" | "comments" | "interactions" | "permissions"

// const content: Record<Content, FeedItemType[]> = {
//   all: ["post", "reply", "like", "repost"],
//   posts: ["post"],
//   comments: ["reply"],
//   interactions: ["like", "repost"],
//   permissions: ["post", "reply", "like", "repost"],
// }

export default function AnalyticsActivity() {
  const { agentData } = useAgentAnalytics()
  const [filteredActions] = useState<FeedAction[]>(agentData.actions)
  const [selectedDateRange, setSelectedDateRange] = useState(14)
  const [selectedContent, setSelectedContent] = useState<Content>("all")

  console.log("agentData: ", agentData)

  return (
    <div className="flex flex-col gap-4">
      <AnalyticsActivityHeader
        selectedDateRange={selectedDateRange}
        setSelectedDateRange={setSelectedDateRange}
      />
      <AnalyticsActivityBody
        selectedContent={selectedContent}
        setSelectedContent={setSelectedContent}
        feed={filteredActions}
      />
    </div>
  )
}

function AnalyticsActivityHeader({
  selectedDateRange,
  setSelectedDateRange,
}: {
  selectedDateRange: number
  setSelectedDateRange: (dateRange: number) => void
}) {
  return (
    <div className="flex items-center justify-between">
      <h3 className="text-lg font-semibold">Activity</h3>
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-0 rounded-md border border-gray-100 bg-gray-50">
          <button
            type="button"
            className={cn(
              "text-md -my-[1px] -ml-[1px] h-9 cursor-pointer rounded-md border px-4 py-1 font-medium",
              selectedDateRange === 7
                ? "border-gray-200 bg-white text-gray-900"
                : "border-transparent text-gray-700 hover:text-gray-900"
            )}
            onClick={() => setSelectedDateRange(7)}
          >
            7 days
          </button>
          <button
            type="button"
            className={cn(
              "text-md -my-[1px] h-9 cursor-pointer rounded-md border px-4 py-1 font-medium",
              selectedDateRange === 14
                ? "border-gray-200 bg-white text-gray-900"
                : "border-transparent text-gray-700 hover:text-gray-900"
            )}
            onClick={() => setSelectedDateRange(14)}
          >
            14 days
          </button>
          <button
            type="button"
            className={cn(
              "text-md -my-[1px] -mr-[1px] h-9 cursor-pointer rounded-md border px-4 py-1 font-medium",
              selectedDateRange === 30
                ? "border-gray-200 bg-white text-gray-900"
                : "border-transparent text-gray-700 hover:text-gray-900"
            )}
            onClick={() => setSelectedDateRange(30)}
          >
            30 days
          </button>
        </div>
        <Button variant="outline" className="shadow-none">
          <Filter className="h-4 w-4" />
          Filter
        </Button>
        <Button variant="outline" className="shadow-none">
          <ArrowDownUp className="h-4 w-4" />
          Sort
        </Button>
      </div>
    </div>
  )
}

function AnalyticsActivityBody({
  selectedContent,
  setSelectedContent,
  feed,
}: {
  selectedContent: Content
  setSelectedContent: (content: Content) => void
  feed: FeedAction[]
}) {
  return (
    <div className="mb-12 rounded-md border border-gray-200">
      <div className="flex flex-col">
        <AnalyticsActivityBodyHeader
          selectedContent={selectedContent}
          setSelectedContent={setSelectedContent}
        />
        <div className="grid grid-cols-12 gap-6 pb-6">
          {selectedContent !== "permissions" && (
            <>
              <AnalyticsBodyFeed content={feed} />
              <AnalyticsBodySettings />
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function AnalyticsActivityBodyHeader({
  selectedContent,
  setSelectedContent,
}: {
  selectedContent: Content
  setSelectedContent: (content: Content) => void
}) {
  return (
    <div className="flex items-center gap-4 border-b border-gray-200 p-3 px-6 pb-0">
      <button
        type="button"
        className={cn(
          "-mb-[1.5px] cursor-pointer border-b-2 px-1 py-1 pb-3 font-medium",
          selectedContent === "all"
            ? "border-purple-500 text-purple-700"
            : "border-transparent text-gray-500 hover:text-gray-900"
        )}
        onClick={() => setSelectedContent("all")}
      >
        All
      </button>
      <button
        type="button"
        className={cn(
          "-mb-[1.5px] cursor-pointer border-b-2 px-1 py-1 pb-3 font-medium",
          selectedContent === "posts"
            ? "border-purple-500 text-purple-700"
            : "border-transparent text-gray-500 hover:text-gray-900"
        )}
        onClick={() => setSelectedContent("posts")}
      >
        Posts
      </button>
      <button
        type="button"
        className={cn(
          "-mb-[1.5px] cursor-pointer border-b-2 px-1 py-1 pb-3 font-medium",
          selectedContent === "comments"
            ? "border-purple-500 text-purple-700"
            : "border-transparent text-gray-500 hover:text-gray-900"
        )}
        onClick={() => setSelectedContent("comments")}
      >
        Comments
      </button>
      <button
        type="button"
        className={cn(
          "-mb-[1.5px] cursor-pointer border-b-2 px-1 py-1 pb-3 font-medium",
          selectedContent === "interactions"
            ? "border-purple-500 text-purple-700"
            : "border-transparent text-gray-500 hover:text-gray-900"
        )}
        onClick={() => setSelectedContent("interactions")}
      >
        Interactions
      </button>
      <button
        type="button"
        className={cn(
          "-mb-[1.5px] cursor-pointer border-b-2 px-1 py-1 pb-3 font-medium",
          selectedContent === "permissions"
            ? "border-purple-500 text-purple-700"
            : "border-transparent text-gray-500 hover:text-gray-900"
        )}
        onClick={() => setSelectedContent("permissions")}
      >
        Permissions
      </button>
    </div>
  )
}

// useEffect(() => {
//   const filteredFeed = feed.filter((item) => {
//     const date = new Date(item.createdAt)
//     const now = new Date()
//     const diffTime = Math.abs(now.getTime() - date.getTime())
//     const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
//     return diffDays <= selectedDateRange
//   })
//   const filteredContent = filteredFeed.filter((item) => {
//     if (selectedContent === "all") return true
//     return content[selectedContent].includes(item.type)
//   })
//   setFilteredFeed(filteredContent)
// }, [feed, selectedDateRange, selectedContent])
