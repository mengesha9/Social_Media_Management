"use client"

import PeriodSelector from "@/components/analytics/period-selector"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import { ListFilterIcon, Settings2Icon } from "lucide-react"
import React, { useState } from "react"
import AgentTimeline from "./agent-timeline"
import AgentSensitivity from "./agent-sensitivity"
import AgentActivityFilters from "./agent-activity-filters"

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
  const [selectedPeriod, setSelectedPeriod] = useState(periods[0].value)
  const [filterView, setFilterView] = useState<"sort" | "filter" | null>(null)
  const [isViewTransitioning, setIsViewTransitioning] = useState(false)


  const handleViewTransition = (value: "sort" | "filter" | null) => {
    setIsViewTransitioning(true)
    setTimeout(() => {
      setFilterView(value)
      setIsViewTransitioning(false)
    }, 200)
  }

  return (
    <SectionLayout flexDirection="column">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold">Activity</h2>
        <div className="flex items-center gap-2"></div>
      </div>

      <div className="flex flex-col border rounded-xl p-4">
        {/* <TabSelector
          permissionNumber={10}
          repliesNumber={20}
          selectedTab={selectedTab}
          setSelectedTab={setSelectedTab}
        /> */}
        {/* <div className="h-px bg-border -mx-4" /> */}
        <div className="flex gap-12 p-4 relative">
          <div className="flex-grow">
            <AgentTimeline time={selectedPeriod as "1mo" | "14d" | "7d"} />
          </div>

          <div
            className={`flex flex-col gap-2 flex-shrink-0 h-fit sticky top-8 w-[450px] transition-all duration-200 ${
              isViewTransitioning ? "opacity-0 translate-y-2" : ""
            }`}
          >
            {filterView === null && (
              <>
                <PeriodSelector
                  periods={periods}
                  selectedPeriod={selectedPeriod}
                  onPeriodChange={setSelectedPeriod}
                />
                <div className="grid grid-cols-2 gap-2 mb-4">
                  <Button
                    variant="outline"
                    onClick={() => handleViewTransition("filter")}
                  >
                    <ListFilterIcon className="w-4 h-4" />
                    Filters
                  </Button>
                  <Button
                    variant="outline"
                    // onClick={() => handleViewTransition("sort")}
                  >
                    <Settings2Icon className="w-4 h-4" />
                    Sort
                  </Button>
                </div>
                <AgentSensitivity />
              </>
            )}
            {filterView === "sort" && <div>Sort</div>}
            {filterView === "filter" && (
              <AgentActivityFilters
                close={() => handleViewTransition(null)}
              />
            )}
          </div>
        </div>
      </div>
    </SectionLayout>
  )
}
