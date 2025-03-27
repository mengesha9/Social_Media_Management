"use client"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import {
  AgentAction,
  LikeActionData,
  PostActionData,
  ReplyActionData,
  RepostActionData,
} from "@/lib/types/agent"
import { format, isToday, isYesterday, startOfDay } from "date-fns"
import LikeEvent from "./event-components/like-event"
import ReplyEvent from "./event-components/reply-event"
import PostEvent from "./event-components/post-event"
import RepostEvent from "./event-components/repost-event"
import { AgentActivityFiltersType } from "@/hooks/use-agent-analytics"
import { InfoIcon, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import styles from "./timeline-styles.module.css"

const groupAgentActionsByDay = (agentActions: AgentAction[]) => {
  // Get unique days by converting each action's date to start of day
  const uniqueDays = [
    ...new Set(
      agentActions.map((action) => startOfDay(action.updatedAt).getTime())
    ),
  ].sort((a, b) => b - a)

  // Group actions by their day
  const grouped = agentActions.reduce(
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
  agentActions: AgentAction[],
  filters: AgentActivityFiltersType
) => {
  return agentActions.filter((action) => {
    if (filters.dateRange.from && filters.dateRange.to) {
      if (filters.dateRange.from.getTime() === filters.dateRange.to.getTime()) {
        // return all actions that happened on the day of the from date
        const actionDay = startOfDay(action.updatedAt).getTime()
        const filterDay = startOfDay(filters.dateRange.from).getTime()
        return actionDay === filterDay
      } else {
        const endOfDay = new Date(filters.dateRange.to)
        endOfDay.setHours(23, 59, 59, 999)

        if (
          new Date(action.updatedAt).getTime() <
            filters.dateRange.from.getTime() ||
          new Date(action.updatedAt).getTime() > endOfDay.getTime()
        ) {
          return false
        }
      }
    }

    if (!filters.actionType.includes(action.type)) {
      return false
    }

    if (!filters.approvedStates.includes(action.status)) {
      return false
    }

    return true
  })
}
export default function AgentTimeline() {
  const {
    agentActions,
    filters,
    areFiltersLoading,
    handleBottomScroll,
    hasMore,
    isMoreLoading,
  } = useAgentAnalytics()

  let dataToDisplay: AgentAction[] = []

  if (filters.actionType.length === 0 || filters.approvedStates.length === 0) {
    dataToDisplay = []
  } else {
    dataToDisplay = filterAgentActions(agentActions, filters)
  }

  const { days, data } = groupAgentActionsByDay(dataToDisplay)

  return (
    <div className="flex flex-col gap-24">
      {days.length === 0 &&
        !areFiltersLoading &&
        (agentActions.length === 0 ? (
          <div className="flex flex-col items-center mt-8">
            <InfoIcon className="w-8 h-8 text-muted-foreground mb-4" />
            <h3 className="font-semibold text-2xl flex-shrink-0">
              No actions found
            </h3>
            <p className="text-muted-foreground text-sm">
              This agent has not taken any actions yet. Please check back later.
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center mt-8">
            <InfoIcon className="w-8 h-8 text-muted-foreground mb-4" />
            <h3 className="font-semibold text-2xl flex-shrink-0">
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
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-2xl flex-shrink-0">
              {formatDayHeader(day)}
            </h3>
            <div className="h-0.5 rounded-full bg-border w-full" />
          </div>
          <div className={`flex flex-col gap-8 ${styles.timelineContainer}`}>
            {data[day].map((action) => (
              <AgentTimelineEvent key={action.id} action={action} />
            ))}
          </div>
        </div>
      ))}
      {areFiltersLoading && (
        <div className="flex flex-col items-center mt-8 opacity-60">
          <Loader2 className="w-8 h-8 text-muted-foreground mb-4 animate-spin" />
          <h3 className="font-medium flex-shrink-0 text-muted-foreground">
            Loading...
          </h3>
        </div>
      )}
      {hasMore ? (
        <div className="flex flex-col items-center mt-8">
          <p className="text-muted-foreground text-sm mb-2">
            Viewing {dataToDisplay.length} actions
          </p>
          <Button
            loading={isMoreLoading}
            onClick={handleBottomScroll}
            variant={"outline"}
          >
            Load more actions
          </Button>
        </div>
      ) : (
        <div className="flex flex-col items-center mt-8">
          <p className="text-muted-foreground text-sm">
            Viewing all {dataToDisplay.length} actions
          </p>
        </div>
      )}
    </div>
  )
}

const AgentTimelineEvent = ({ action }: { action: AgentAction }) => {
  switch (action.type) {
    case "post":
      return (
        <PostEvent action={action as AgentAction & { data: PostActionData }} />
      )
    case "like":
      return (
        <LikeEvent action={action as AgentAction & { data: LikeActionData }} />
      )
    case "reply":
      return (
        <ReplyEvent
          action={action as AgentAction & { data: ReplyActionData }}
        />
      )
    case "repost":
      return (
        <RepostEvent
          action={action as AgentAction & { data: RepostActionData }}
        />
      )
  }
}
