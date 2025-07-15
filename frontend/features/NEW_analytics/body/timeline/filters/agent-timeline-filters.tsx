"use client"
import React from "react"
import ActionTypeFilter from "./action-type-filter"
import ActionDateFilter from "./action-date-filter"
import { AgentActionFilters, useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { FilterIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function AgentTimelineFilters() {
  return (
    <>
      <FullSizeFilter />
      <MidsizeFilter />
    </>
  )
}

const FullSizeFilter = () => {
  return (
    <div className="sticky top-4 mt-4 mr-4 flex h-fit w-80 flex-shrink-0 flex-col gap-4 rounded-lg border p-4 max-lg:hidden xl:w-100 2xl:w-125">
      <ActionTypeFilter />
      <ActionDateFilter />
    </div>
  )
}

const MidsizeFilter = () => {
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
            <ActionTypeFilter />
            <ActionDateFilter />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}
