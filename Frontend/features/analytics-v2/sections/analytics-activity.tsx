"use client"

import { Button } from "@/components/ui/button"
import { useAgentAnalytics } from "@/context/analytics-provider"
import AnalyticsBodyFeed from "@/features/analytics-v2/body/analytics-body-feed"
import AnalyticsBodySettings from "@/features/analytics-v2/body/analytics-body-settings"
import { cn } from "@/utils/ui/utils"
import { ArrowDown01, ArrowDown10 } from "lucide-react"
import { useEffect, useState } from "react"
import { ActionType, FeedAction } from "../analytics-page"
import AnalyticsBodyPermissions from "../body/analytics-body-permission"

type Content = "all" | "posts" | "comments" | "interactions" | "permissions"

const content: Record<Content, ActionType[]> = {
  all: ["post", "reply", "like", "repost"],
  posts: ["post"],
  comments: ["reply"],
  interactions: ["like", "repost"],
  permissions: [],
}

type DateRange = 1 | 7 | 14 | 30

export default function AnalyticsActivity() {
  const { agentData, activityFilter, activityDateRange, setActivityDateRange } =
    useAgentAnalytics()
  const [filteredActions, setFilteredActions] = useState<FeedAction[]>(
    agentData.actions
  )
  const [selectedDateRange, setSelectedDateRange] = useState<
    DateRange | undefined
  >(14)
  const [selectedContent, setSelectedContent] = useState<Content>("all")
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  // Toggle sort order
  const toggleSortOrder = () => {
    setSortOrder(prevOrder => prevOrder === 'desc' ? 'asc' : 'desc')
  }

  useEffect(() => {
    // Reset activity date range when selecting a date button
    if (selectedDateRange) {
      setActivityDateRange({ from: undefined, to: undefined })
    }
  }, [selectedDateRange, setActivityDateRange])

  useEffect(() => {
    // If activityDateRange is set, set selectedDateRange to null
    if (activityDateRange?.from) {
      setSelectedDateRange(undefined)
    }

    const now = new Date()
    let cutoffDate: Date | undefined

    // Calculate cutoff date if selectedDateRange is set
    if (selectedDateRange) {
      cutoffDate = new Date(
        now.getTime() - selectedDateRange * 24 * 60 * 60 * 1000
      )
    }

    const filteredActions = agentData.actions.filter((action) => {
      const actionDate = new Date(action.createdAt)
      let isWithinDateRange = true

      // Apply custom date range from calendar if set
      if (activityDateRange?.from) {
        isWithinDateRange = actionDate >= activityDateRange.from
        if (activityDateRange.to) {
          isWithinDateRange =
            isWithinDateRange && actionDate <= activityDateRange.to
        }
      } else if (cutoffDate) {
        // Otherwise use the selected date range if cutoffDate is defined
        isWithinDateRange = actionDate >= cutoffDate
      }

      const isMatchingContentType = content[selectedContent].includes(
        action.type
      )
      const isMatchingStatus = activityFilter
        ? action.status === activityFilter
        : true

      return isMatchingContentType && isWithinDateRange && isMatchingStatus
    })

    // Sort filtered actions based on createdAt date
    const sortedActions = [...filteredActions].sort((a, b) => {
      const dateA = new Date(a.createdAt).getTime()
      const dateB = new Date(b.createdAt).getTime()
      return sortOrder === 'asc' ? dateA - dateB : dateB - dateA
    })

    setFilteredActions(sortedActions)
  }, [
    agentData.actions,
    selectedContent,
    selectedDateRange,
    activityFilter,
    activityDateRange,
    sortOrder,
  ])

  console.log("agentData: ", agentData)

  return (
    <div className="flex flex-col gap-4">
      <AnalyticsActivityHeader
        selectedDateRange={selectedDateRange}
        setSelectedDateRange={setSelectedDateRange}
        sortOrder={sortOrder}
        toggleSortOrder={toggleSortOrder}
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
  sortOrder,
  toggleSortOrder,
}: {
  selectedDateRange: DateRange | undefined
  setSelectedDateRange: (dateRange: DateRange | undefined) => void
  sortOrder: 'asc' | 'desc'
  toggleSortOrder: () => void
}) {
  const dateRanges: DateRange[] = [1, 7, 14, 30]

  return (
    <div className="flex items-center justify-between">
      <h3 className="text-lg font-semibold">Activity</h3>
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-0 rounded-md border border-gray-100 bg-gray-50">
          {dateRanges.map((range, index) => (
            <button
              key={range}
              type="button"
              className={cn(
                "text-md -my-[1px] h-9 cursor-pointer rounded-md border px-4 py-1 font-medium",
                index === 0 && "-ml-[1px]",
                index === dateRanges.length - 1 && "-mr-[1px]",
                selectedDateRange === range
                  ? "border-gray-200 bg-white text-gray-900"
                  : "border-transparent text-gray-700 hover:text-gray-900"
              )}
              onClick={() => setSelectedDateRange(range)}
            >
              {range === 1 ? "Today" : `${range} days`}
            </button>
          ))}
        </div>
        <Button variant="outline" className="shadow-none" onClick={toggleSortOrder}>
          {sortOrder === 'asc' ? (
            <ArrowDown01 className="h-4 w-4" />
          ) : (
            <ArrowDown10 className="h-4 w-4" />
          )}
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
          {selectedContent === "permissions" && <AnalyticsBodyPermissions />}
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
