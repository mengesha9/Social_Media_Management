"use client"

import PeriodSelector from "@/components/analytics/period-selector"
import SectionLayout from "@/components/layout/section-layout"
import AgentActivityFilters from "./agent-activity-filters"
import NewAgentTimeline from "./agent-timeline"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"

const periods = [
  { label: "1 Month", value: "1mo" },
  { label: "14 days", value: "14d" },
  { label: "7 days", value: "7d" },
  { label: "24 hours", value: "24h" },
]

type ActionType = "likes" | "replies" | "posts" | "retweets"

export type AgentActivityFiltersType = {
  actionType: ActionType[]
}

export default function AgentActivity() {
  const { selectedPeriod, setSelectedPeriod } = useAgentAnalytics()
  return (
    <SectionLayout flexDirection="column">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold">Activity</h2>
        <div className="flex items-center gap-2"></div>
      </div>

      <div className="flex flex-col border rounded-xl p-4">
        {/* <div className="h-px bg-border -mx-4" /> */}
        <div className="flex gap-12 p-4 relative">
          <div className="flex-grow">
            <NewAgentTimeline />
          </div>

          <div className="flex flex-col gap-4 flex-shrink-0 h-fit sticky top-8 w-[450px]">
            {/* <PeriodSelector
              periods={periods}
              selectedPeriod={selectedPeriod}
              onPeriodChange={setSelectedPeriod}
            /> */}

            {/* <AgentActivityFilters /> */}
          </div>
        </div>
      </div>
    </SectionLayout>
  )
}
