"use client"

import SectionLayout from "@/components/layout/section-layout"
import AgentActivityFilters from "./filters/agent-activity-filters"
import AgentTimeline from "./agent-timeline"

export default function AgentActivity() {
  return (
    <SectionLayout flexDirection="column">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold">Activity</h2>
        <div className="flex items-center gap-2"></div>
      </div>

      <div className="flex flex-col border rounded-xl p-4">
        <div className="flex gap-12 p-4 relative">
          <div className="flex-grow">
            <AgentTimeline />
          </div>

          <div className="flex flex-col gap-4 flex-shrink-0 h-fit sticky top-8 w-[450px]">
            <AgentActivityFilters />
          </div>
        </div>
      </div>
    </SectionLayout>
  )
}
