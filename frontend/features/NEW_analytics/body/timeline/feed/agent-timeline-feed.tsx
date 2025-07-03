import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import React from "react"
import FeedItem from "./feed-item"

export default function AgentTimelineFeed() {
  const { actions } = useAgentAnalytics()
  return (
    <div className="flex flex-grow flex-col gap-4 pt-4">
      {actions.map((action) => (
        <FeedItem key={action.id} action={action} />
      ))}
    </div>
  )
}
