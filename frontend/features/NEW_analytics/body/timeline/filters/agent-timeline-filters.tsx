"use client"
import React from "react"
import ActionTypeFilterDropdown from "./action-type-filter-dropdown"
import ActionDateFilter from "./action-date-filter"
import { AgentActionFilters, useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { FilterIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TwitterAgentBehaviorFormCompact } from "../../settings/twitter-behavior-form-compact"

export default function AgentTimelineFilters() {
  return (
    <>
      <FullSizeFilter />
      <MidsizeFilter />
    </>
  )
}

const FullSizeFilter = () => {
  const { filters, setFilters, agentData } = useAgentAnalytics()
  return (
    <div className="sticky top-4 mt-4 mr-4 flex h-fit w-80 flex-shrink-0 flex-col gap-4 max-lg:hidden xl:w-100 2xl:w-125">
      {/* Filters section */}
      <div className="rounded-lg border p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium">Filters</h3>
        </div>
        <div className="space-y-3">
          <ActionTypeFilterDropdown />
          <ActionDateFilter
            filters={filters}
            setFilters={(filters) => setFilters(filters as AgentActionFilters)}
          />
        </div>
      </div>
      
      {/* Twitter Behavior Form */}
      {agentData.client === "twitter" && (
        <div className="rounded-lg border p-3">
          <h3 className="text-sm font-medium mb-2">Agent Behavior</h3>
          <TwitterAgentBehaviorFormCompact />
        </div>
      )}
    </div>
  )
}

const MidsizeFilter = () => {
  const { filters, setFilters } = useAgentAnalytics()
  return (
    <div className="sticky top-4 right-4 h-fit max-md:hidden lg:hidden">
      <div className="absolute top-4 right-4">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline">
              <FilterIcon />
              Filters
            </Button>
          </PopoverTrigger>
          <PopoverContent
            collisionPadding={24}
            className="flex w-90 flex-col gap-4 max-md:hidden lg:hidden"
          >
            <ActionTypeFilterDropdown />
            <ActionDateFilter
              filters={filters}
              setFilters={(filters) => setFilters(filters as AgentActionFilters)}
            />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}
