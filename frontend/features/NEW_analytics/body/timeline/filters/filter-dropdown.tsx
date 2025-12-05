"use client"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { AgentActionFilters, useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { cn } from "@/utils/ui/utils"
import { FilterIcon } from "lucide-react"
import React, { useMemo } from "react"
import ActionDateFilter from "./action-date-filter"

const ALL_ACTION_TYPES = [
  { value: "post", label: "Posts" },
  { value: "reply", label: "Replies" },
  { value: "comment", label: "Comments" },
  { value: "like", label: "Likes" },
  { value: "repost", label: "Reposts" },
  { value: "quote", label: "Quotes" },
  { value: "upvote", label: "Upvotes" },
  { value: "downvote", label: "Downvotes" },
] as const

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "scheduled", label: "Scheduled" },
  { value: "approved", label: "Posted" },
  { value: "rejected", label: "Rejected" },
  { value: "failed", label: "Failed" },
  { value: "flagged", label: "Flagged" },
] as const

const getPlatformActionTypes = (client: string) => {
  switch (client) {
    case "twitter":
      return ALL_ACTION_TYPES.filter((type) =>
        ["post", "reply", "like", "repost", "quote"].includes(type.value),
      )
    case "linkedin":
      return ALL_ACTION_TYPES.filter((type) =>
        ["post", "reply", "comment", "like", "repost", "quote"].includes(type.value),
      )
    case "reddit":
      return ALL_ACTION_TYPES.filter((type) =>
        ["post", "comment", "upvote", "downvote"].includes(type.value),
      )
    default:
      return ALL_ACTION_TYPES
  }
}

export default function FilterDropdown() {
  const { filters, setFilters, agentData } = useAgentAnalytics()
  const [open, setOpen] = React.useState(false)

  const platformActionTypes = useMemo(
    () => getPlatformActionTypes(agentData.client),
    [agentData.client],
  )

  const isAllActionTypesSelected = useMemo(() => {
    const platformActionTypeValues = platformActionTypes.map((t) => t.value)
    return platformActionTypeValues.every((type) => filters.actionType.includes(type as any))
  }, [filters.actionType, platformActionTypes])

  const isAllStatusSelected = useMemo(() => {
    const statusValues = STATUS_OPTIONS.map((s) => s.value)
    return statusValues.every((status) => filters.approvalState.includes(status as any))
  }, [filters.approvalState])

  // Calculate active filter count (count filter groups, not individual filters)
  const activeFilterCount = useMemo(() => {
    let count = 0

    // Count action type filter group (if not all selected)
    if (!isAllActionTypesSelected) {
      count += 1
    }

    // Count status filter group (if not all selected)
    if (!isAllStatusSelected) {
      count += 1
    }

    // Count date filter group (if any date filter is active)
    if (filters.startDate || filters.endDate) {
      count += 1
    }

    return count
  }, [filters, isAllActionTypesSelected, isAllStatusSelected])

  const handleActionTypeClick = (actionType: string) => {
    setFilters((prev) => {
      if (actionType === "all") {
        return {
          ...prev,
          actionType: platformActionTypes.map((t) => t.value as any),
        }
      }

      if (isAllActionTypesSelected) {
        return {
          ...prev,
          actionType: [actionType as any],
        }
      }

      if (prev.actionType.includes(actionType as any)) {
        if (prev.actionType.length === 1) {
          return {
            ...prev,
            actionType: platformActionTypes.map((t) => t.value as any),
          }
        }
        const newActionTypes = prev.actionType.filter((type) => type !== actionType)
        const platformActionTypeValues = platformActionTypes.map((t) => t.value)
        const allSelected =
          platformActionTypeValues.length === newActionTypes.length &&
          platformActionTypeValues.every((type) => newActionTypes.includes(type as any))

        return {
          ...prev,
          actionType: allSelected ? platformActionTypes.map((t) => t.value as any) : newActionTypes,
        }
      } else {
        const newActionTypes = [...prev.actionType, actionType as any]
        const platformActionTypeValues = platformActionTypes.map((t) => t.value)
        const allSelected =
          platformActionTypeValues.length === newActionTypes.length &&
          platformActionTypeValues.every((type) => newActionTypes.includes(type as any))

        return {
          ...prev,
          actionType: allSelected ? platformActionTypes.map((t) => t.value as any) : newActionTypes,
        }
      }
    })
  }

  const handleStatusClick = (status: string) => {
    setFilters((prev) => {
      if (status === "all") {
        return {
          ...prev,
          approvalState: STATUS_OPTIONS.map((s) => s.value as any),
        }
      }

      if (isAllStatusSelected) {
        return {
          ...prev,
          approvalState: [status as any],
        }
      }

      if (prev.approvalState.includes(status as any)) {
        if (prev.approvalState.length === 1) {
          return {
            ...prev,
            approvalState: STATUS_OPTIONS.map((s) => s.value as any),
          }
        }
        const newStatuses = prev.approvalState.filter((s) => s !== status)
        const statusValues = STATUS_OPTIONS.map((s) => s.value)
        const allSelected =
          statusValues.length === newStatuses.length &&
          statusValues.every((s) => newStatuses.includes(s as any))

        return {
          ...prev,
          approvalState: allSelected ? STATUS_OPTIONS.map((s) => s.value as any) : newStatuses,
        }
      } else {
        const newStatuses = [...prev.approvalState, status as any]
        const statusValues = STATUS_OPTIONS.map((s) => s.value)
        const allSelected =
          statusValues.length === newStatuses.length &&
          statusValues.every((s) => newStatuses.includes(s as any))

        return {
          ...prev,
          approvalState: allSelected ? STATUS_OPTIONS.map((s) => s.value as any) : newStatuses,
        }
      }
    })
  }

  const isActionTypeSelected = (actionType: string) => {
    if (actionType === "all") {
      return isAllActionTypesSelected
    }
    return filters.actionType.includes(actionType as any)
  }

  const isStatusSelected = (status: string) => {
    if (status === "all") {
      return isAllStatusSelected
    }
    return filters.approvalState.includes(status as any)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="w-full gap-2 md:w-auto">
          <FilterIcon className="h-4 w-4" />
          <span className="flex-1 text-left md:flex-initial md:text-center">
            {activeFilterCount > 0
              ? `${activeFilterCount} Filter${activeFilterCount !== 1 ? "s" : ""}`
              : "Filters"}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[85vh] w-[calc(100vw-2rem)] max-w-[420px] overflow-y-auto p-4 sm:p-6"
        side="bottom"
        sideOffset={8}
      >
        <div className="flex flex-col gap-4 sm:gap-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold">Filters</h3>
            {activeFilterCount > 0 && (
              <span className="text-muted-foreground text-sm">
                {activeFilterCount} Filter{activeFilterCount !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          {/* 1. Action Type */}
          <div className="flex flex-col gap-2">
            <div className="text-muted-foreground text-sm font-medium">Action Type</div>
            <div className="flex flex-wrap gap-2">
              <FilterCheckboxButton
                label="All"
                isActive={isAllActionTypesSelected}
                onClick={() => handleActionTypeClick("all")}
              />
              {platformActionTypes.map((type) => (
                <FilterCheckboxButton
                  key={type.value}
                  label={type.label}
                  isActive={isActionTypeSelected(type.value)}
                  onClick={() => handleActionTypeClick(type.value)}
                />
              ))}
            </div>
          </div>

          {/* 2. Status */}
          <div className="flex flex-col gap-2">
            <div className="text-muted-foreground text-sm font-medium">Status</div>
            <div className="flex flex-wrap gap-2">
              <FilterCheckboxButton
                label="All"
                isActive={isAllStatusSelected}
                onClick={() => handleStatusClick("all")}
              />
              {STATUS_OPTIONS.map((status) => (
                <FilterCheckboxButton
                  key={status.value}
                  label={status.label}
                  isActive={isStatusSelected(status.value)}
                  onClick={() => handleStatusClick(status.value)}
                />
              ))}
            </div>
          </div>

          {/* 3. Date (Before/After) and 4. From (presets) */}
          <div className="flex flex-col gap-2">
            <div className="text-muted-foreground text-sm font-medium">Date Range</div>
            <ActionDateFilter
              filters={filters}
              setFilters={(filters) => setFilters(filters as AgentActionFilters)}
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

const FilterCheckboxButton = ({
  label,
  isActive,
  onClick,
}: {
  label: string
  isActive: boolean
  onClick: () => void
}) => {
  return (
    <div
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-sm border px-1.5 py-1 text-sm transition-colors duration-75 select-none",
        "bg-[var(--muted)]",
        isActive
          ? "text-foreground border-[var(--primary-button-bg)]/50"
          : "border-border hover:bg-accent text-muted-foreground hover:text-foreground",
      )}
      onClick={onClick}
    >
      <div
        className={cn(
          "flex size-4 items-center justify-center rounded border transition-all duration-100",
          isActive ? "border-[var(--primary-button-bg)]/50" : "border-border",
        )}
      >
        {isActive && (
          <div
            className={cn("size-2.5 bg-[var(--primary-button-bg)] transition-all duration-100")}
          />
        )}
      </div>
      {label}
    </div>
  )
}
