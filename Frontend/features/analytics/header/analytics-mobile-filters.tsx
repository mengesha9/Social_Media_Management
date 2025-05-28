import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { ActionApprovalStates } from "@/types/agent"
import { FilterXIcon } from "lucide-react"
import React from "react"
import AgentActivityFilters from "../timeline/agent-activity-filters"
import { Separator } from "@/components/ui/separator"
import { FunnelIcon } from "@heroicons/react/24/outline"

export default function AnalyticsMobileFilters() {
  return (
    <Drawer>
      <DrawerTrigger asChild>
        <Button variant="outline">
          <FunnelIcon className="h-4 w-4" />
          Filter
        </Button>
      </DrawerTrigger>
      <DrawerContent className="h-full max-h-[75vh]">
        <DrawerHeader className="overflow-y-auto pb-12">
          <div className="flex items-center justify-between">
            <DrawerTitle
              className="animate-pop-up-in text-2xl"
              style={{
                animationDelay: "0.14s",
              }}
            >
              Filters
            </DrawerTitle>
            <ResetFilters />
          </div>

          <Separator
            className="animate-pop-up-in my-2"
            style={{ animationDelay: "0.22s" }}
          />
          <AgentActivityFilters view="mobile" />
        </DrawerHeader>
      </DrawerContent>
    </Drawer>
  )
}

export const statusFilterOptions = [
  "approved",
  "rejected",
  "pending",
  "scheduled",
] satisfies ActionApprovalStates[]

const ResetFilters = () => {
  const { handleFiltersChange, handleSortChange } = useAgentAnalytics()
  return (
    <Button
      variant="outline"
      className="animate-pop-up-in"
      style={{
        animationDelay: "0.18s",
      }}
      onClick={() => {
        handleFiltersChange({
          status: statusFilterOptions,
          startDate: undefined,
          endDate: undefined,
        })
        handleSortChange({
          currentSortingRule: "updatedAt",
          updatedAt: "desc",
          createdAt: "desc",
          postAt: "desc",
        })
      }}
    >
      <FilterXIcon className="h-4 w-4" />
      Clear filters
    </Button>
  )
}
