"use client"
import React from "react"
import ActionTypeFilter from "./action-type-filter"
import ActionDateFilter from "./action-date-filter"
import {
  AgentActionFilters,
  useAgentAnalytics,
} from "@/features/NEW_analytics/analytics-provider"

export default function AgentTimelineFilters() {
  return (
    <div className="sticky top-4 mt-4 mr-4 flex h-fit w-80 flex-shrink-0 flex-col gap-4 rounded-lg border p-4 xl:w-100 2xl:w-125">
      <ActionTypeFilter />
      <FilterWrapper />
    </div>
  )
}

// for render stuff
export const FilterWrapper = () => {
  const { filters, setFilters } = useAgentAnalytics()

  return (
    <ActionDateFilter
      filters={filters}
      setFilters={(filters) => setFilters(filters as AgentActionFilters)}
    />
  )
}
