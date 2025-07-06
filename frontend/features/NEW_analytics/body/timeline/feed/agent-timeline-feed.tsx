import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import React from "react"
import FeedItem from "./feed-item"
import { Loader2Icon } from "lucide-react"
import ActionOverview from "./timeline-overview"

export default function AgentTimelineFeed() {
  const { actions, isLoading } = useAgentAnalytics()

  return (
    <div className="flex flex-grow flex-col gap-4 pt-4">
      <ActionOverview />
      {isLoading ? (
        <div className="flex w-full items-center justify-center py-12">
          <Loader2Icon className="text-muted-foreground size-10 animate-spin" />
        </div>
      ) : actions.length > 0 ? (
        <ActionList />
      ) : (
        <div className="flex w-full items-center justify-center py-12">
          <p className="text-muted-foreground">No actions found</p>
        </div>
      )}
    </div>
  )
}

const ActionList = () => {
  const { actions } = useAgentAnalytics()
  return (
    <div className="flex flex-col gap-4">
      {actions.map((action) => (
        <FeedItem key={action.id} action={action} />
      ))}
    </div>
  )
}
