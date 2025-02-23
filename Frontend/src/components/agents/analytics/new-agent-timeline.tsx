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
import { useMemo } from "react"
import LikeEvent from "./event-components/like-event"
import ReplyEvent from "./event-components/reply-event"
import PostEvent from "./event-components/post-event"
import RepostEvent from "./event-components/repost-event"

const groupAgentActionsByDay = (agentActions: AgentAction[]) => {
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
  const sortedDays = Object.keys(grouped)
    .map(Number)
    .sort((a, b) => b - a)
  return { days: sortedDays, data: grouped }
}

const formatDayHeader = (timestamp: number) => {
  const date = new Date(timestamp)
  if (isToday(date)) return "Today"
  if (isYesterday(date)) return "Yesterday"
  return format(date, "MMMM do")
}

export default function NewAgentTimeline() {
  const { agentActions, agentStatus } = useAgentAnalytics()

  const { days, data } = useMemo(
    () => groupAgentActionsByDay(agentActions),
    [agentActions.length]
  )

  return (
    <div className="flex flex-col gap-24">
      {days.map((day) => (
        <div key={day} className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-2xl flex-shrink-0">
              {formatDayHeader(day)}
            </h3>
            <div className="h-0.5 rounded-full bg-border w-full" />
          </div>
          <div className="flex flex-col gap-12">
            {data[day].map((action) => (
              <AgentTimelineEvent key={action.id} action={action} />
            ))}
          </div>
        </div>
      ))}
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
