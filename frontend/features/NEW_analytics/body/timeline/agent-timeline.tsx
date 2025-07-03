"use client"

import React from "react"
import AgentTimelineFilters from "./filters/agent-timeline-filters"
import AgentTimelineFeed from "./feed/agent-timeline-feed"

export default function AgentTimeline() {
  return (
    <div className="flex gap-4 pb-4">
      <AgentTimelineFeed />
      <AgentTimelineFilters />
    </div>
  )
}
