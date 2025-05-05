import {
  AgentActionsHasMore,
  AgentActivityFiltersType,
  SortType,
  useAgentAnalytics,
} from "@/context/analytics-provider"
import React from "react"
import { format, isToday, isYesterday, startOfDay } from "date-fns"
import { InfoIcon, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import styles from "@/styles/agent-activity.module.css"
import { ActionInfo } from "@/types/agent"
import FeedItem from "./events/feed-item"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"

const groupAgentActionsByDay = (agentActions: ActionInfo[], sort: SortType) => {
  // Parse dates if they are strings
  const parsedActions = agentActions.map((action) => ({
    ...action,
    createdAt:
      typeof action.createdAt === "string"
        ? new Date(action.createdAt)
        : action.createdAt,
    updatedAt:
      typeof action.updatedAt === "string"
        ? new Date(action.updatedAt)
        : action.updatedAt,
  }))

  // Get unique days by converting each action's date to start of day
  const uniqueDays = [
    ...new Set(
      parsedActions.map((action) => startOfDay(action.updatedAt).getTime())
    ),
  ].sort((a, b) => (sort[sort.currentSortingRule] === "asc" ? a - b : b - a))

  // Group actions by their day
  const grouped = parsedActions.reduce(
    (acc, action) => {
      const date = startOfDay(action.updatedAt).getTime()
      if (!acc[date]) {
        acc[date] = []
      }
      acc[date].push(action)
      return acc
    },
    {} as Record<number, typeof agentActions>
  )

  return { days: uniqueDays, data: grouped }
}
const formatDayHeader = (timestamp: number) => {
  const date = new Date(timestamp)
  if (isToday(date)) return "Today"
  if (isYesterday(date)) return "Yesterday"

  return format(date, "MMMM do")
}

const filterAgentActions = (
  agentActions: ActionInfo[],
  filters: AgentActivityFiltersType
) => {
  return agentActions.filter((action) => {
    if (filters.startDate && filters.endDate) {
      if (filters.startDate.getTime() === filters.endDate.getTime()) {
        // return all actions that happened on the day of the from date
        const actionDay = startOfDay(action.updatedAt).getTime()
        const filterDay = startOfDay(filters.startDate).getTime()
        return actionDay === filterDay
      } else {
        const endOfDay = new Date(filters.endDate)
        endOfDay.setHours(23, 59, 59, 999)

        if (
          new Date(action.updatedAt).getTime() < filters.startDate.getTime() ||
          new Date(action.updatedAt).getTime() > endOfDay.getTime()
        ) {
          return false
        }
      }
    }

    if (!filters.status.includes(action.status)) {
      return false
    }

    return true
  })
}

export default function AgentTimeline({
  initialActions,
}: {
  initialActions: ActionInfo[]
}) {
  const {
    filters,
    areFiltersLoading,
    handleBottomScroll,
    hasMore,
    isMoreLoading,
    activeTab,
    sort,
  } = useAgentAnalytics()
  let dataToDisplay: ActionInfo[] = []

  if (filters.status.length === 0) {
    dataToDisplay = []
  } else {
    dataToDisplay = filterAgentActions(initialActions, filters)
  }

  if (sort[sort.currentSortingRule] === "asc") {
    // only sort like this, bc data is already sorted desc by default
    dataToDisplay.sort((a, b) => {
      const aValue = a[sort.currentSortingRule]
      const bValue = b[sort.currentSortingRule]

      if (aValue === bValue) {
        return 0
      }

      if (aValue === null) {
        return -1
      }

      if (bValue === null) {
        return -1
      }

      return aValue.getTime() - bValue.getTime()
    })
  }
  const { days, data } = groupAgentActionsByDay(dataToDisplay, sort)
  return (
    <div className="flex flex-col gap-24">
      {days.length === 0 &&
        !areFiltersLoading &&
        (initialActions.length === 0 ? (
          <div className="mt-8 flex flex-col items-center">
            <InfoIcon className="text-muted-foreground mb-4 h-8 w-8" />
            <h3 className="flex-shrink-0 text-lg font-medium">
              No actions found
            </h3>
            <p className="text-muted-foreground text-sm">
              This agent has not taken any actions yet. Please check back later.
            </p>
          </div>
        ) : (
          <div className="mt-8 flex flex-col items-center">
            <InfoIcon className="text-muted-foreground mb-4 h-8 w-8" />
            <h3 className="flex-shrink-0 text-lg font-medium">
              No actions found
            </h3>
            <p className="text-muted-foreground text-sm">
              No actions were found for the selected filters. Try changing your
              filters.
            </p>
          </div>
        ))}
      {days.map((day) => (
        <div key={day} className="flex flex-col gap-4">
          <div className="flex items-center gap-2 px-2">
            <h3 className="flex-shrink-0 text-lg font-medium">
              {formatDayHeader(day)}
            </h3>
            <div className="bg-border h-0.5 w-full rounded-full" />
          </div>
          <div className={`flex flex-col gap-2 ${styles.timelineContainer}`}>
            {data[day].map((action) => (
              <FeedItem key={action.id} action={action} />
            ))}
          </div>
        </div>
      ))}
      {areFiltersLoading && (
        <div className="mt-8 flex flex-col items-center">
          <AnimatedLogoOutline strokeWidth="26px" className="h-24 w-24" />
          <h3 className="text-muted-foreground/60 flex-shrink-0 font-medium">
            Loading...
          </h3>
        </div>
      )}

      {hasMore[activeTab as keyof AgentActionsHasMore] ? (
        <div className="my-8 flex flex-col items-center">
          {isMoreLoading ? (
            <AnimatedLogoOutline strokeWidth="26px" className="h-16 w-16" />
          ) : (
            <Button
              loading={isMoreLoading}
              onClick={handleBottomScroll}
              variant={"outline"}
            >
              Load more actions
            </Button>
          )}
          <p className="text-muted-foreground mt-2 text-sm">
            Viewing {dataToDisplay.length} actions
          </p>
        </div>
      ) : (
        <div className="my-8 flex flex-col items-center">
          <p className="text-muted-foreground text-sm">
            Viewing all {dataToDisplay.length} actions
          </p>
        </div>
      )}
    </div>
  )
}
