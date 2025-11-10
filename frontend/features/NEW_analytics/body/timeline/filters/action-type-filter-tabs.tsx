"use client"
import { useAgentAnalytics, AgentActionFilters } from "@/features/NEW_analytics/analytics-provider"
import { cn } from "@/utils/ui/utils"
import React, { useMemo, useState } from "react"
import ActionDateFilter from "./action-date-filter"
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react"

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
      return ALL_ACTION_TYPES.filter(
        (type) => ["post", "reply", "like", "repost", "quote"].includes(type.value)
      )
    case "linkedin":
      return ALL_ACTION_TYPES.filter(
        (type) => ["post", "reply", "comment", "like", "repost", "quote"].includes(type.value)
      )
    case "reddit":
      return ALL_ACTION_TYPES.filter(
        (type) => ["post", "comment", "upvote", "downvote"].includes(type.value)
      )
    default:
      return ALL_ACTION_TYPES
  }
}

export default function ActionTypeFilterTabs() {
  const { filters, setFilters, agentData } = useAgentAnalytics()
  const [isExpanded, setIsExpanded] = useState(true)

  const platformActionTypes = useMemo(
    () => getPlatformActionTypes(agentData.client),
    [agentData.client]
  )

  const isAllActionTypesSelected = useMemo(() => {
    const platformActionTypeValues = platformActionTypes.map((t) => t.value)
    return platformActionTypeValues.every((type) => filters.actionType.includes(type as any))
  }, [filters.actionType, platformActionTypes])

  const isAllStatusSelected = useMemo(() => {
    const statusValues = STATUS_OPTIONS.map((s) => s.value)
    return statusValues.every((status) => filters.approvalState.includes(status as any))
  }, [filters.approvalState])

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
        const allSelected = platformActionTypeValues.length === newActionTypes.length &&
          platformActionTypeValues.every((type) => newActionTypes.includes(type as any))
        
        return {
          ...prev,
          actionType: allSelected ? platformActionTypes.map((t) => t.value as any) : newActionTypes,
        }
      } else {
        const newActionTypes = [...prev.actionType, actionType as any]
        const platformActionTypeValues = platformActionTypes.map((t) => t.value)
        const allSelected = platformActionTypeValues.length === newActionTypes.length &&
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
        const allSelected = statusValues.length === newStatuses.length &&
          statusValues.every((s) => newStatuses.includes(s as any))
        
        return {
          ...prev,
          approvalState: allSelected ? STATUS_OPTIONS.map((s) => s.value as any) : newStatuses,
        }
      } else {
        const newStatuses = [...prev.approvalState, status as any]
        const statusValues = STATUS_OPTIONS.map((s) => s.value)
        const allSelected = statusValues.length === newStatuses.length &&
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
    <div className="flex flex-col gap-2">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center justify-between w-full py-2 hover:bg-muted/50 rounded-md px-1 transition-colors"
      >
        <h3 className="text-base font-semibold">Filters</h3>
        {isExpanded ? (
          <ChevronUpIcon className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDownIcon className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      <div
        className={cn(
          "overflow-hidden transition-all duration-300 ease-in-out",
          isExpanded ? "max-h-[1000px] opacity-100" : "max-h-0 opacity-0"
        )}
      >
        <div className="flex flex-col lg:flex-row gap-6 pt-2">
          <div className="flex-1 flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <div className="text-sm font-medium text-muted-foreground">Action Type</div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleActionTypeClick("all")}
                  className={cn(
                    "px-3 py-1.5 text-sm font-medium rounded-md transition-all duration-200",
                    "border",
                    isAllActionTypesSelected
                      ? "bg-[var(--primary-button-bg)] text-primary-foreground border-[var(--primary-button-bg)]"
                      : "bg-background text-foreground border-border hover:bg-muted"
                  )}
                >
                  All
                </button>
                {platformActionTypes.map((type) => (
                  <button
                    key={type.value}
                    onClick={() => handleActionTypeClick(type.value)}
                    className={cn(
                      "px-3 py-1.5 text-sm font-medium rounded-md transition-all duration-200",
                      "border",
                      isActionTypeSelected(type.value)
                        ? "bg-[var(--primary-button-bg)] text-primary-foreground border-[var(--primary-button-bg)]"
                        : "bg-background text-foreground border-border hover:bg-muted"
                    )}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-sm font-medium text-muted-foreground">Status</div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleStatusClick("all")}
                  className={cn(
                    "px-3 py-1.5 text-sm font-medium rounded-md transition-all duration-200",
                    "border",
                    isAllStatusSelected
                      ? "bg-[var(--primary-button-bg)] text-primary-foreground border-[var(--primary-button-bg)]"
                      : "bg-background text-foreground border-border hover:bg-muted"
                  )}
                >
                  All
                </button>
                {STATUS_OPTIONS.map((status) => (
                  <button
                    key={status.value}
                    onClick={() => handleStatusClick(status.value)}
                    className={cn(
                      "px-3 py-1.5 text-sm font-medium rounded-md transition-all duration-200",
                      "border",
                      isStatusSelected(status.value)
                        ? "bg-[var(--primary-button-bg)] text-primary-foreground border-[var(--primary-button-bg)]"
                        : "bg-background text-foreground border-border hover:bg-muted"
                    )}
                  >
                    {status.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="w-full lg:w-auto lg:min-w-[280px] lg:max-w-[320px] flex-shrink-0">
            <div className="flex flex-col gap-2">
              <div className="text-sm font-medium text-muted-foreground">Date Range</div>
              <ActionDateFilter
                filters={filters}
                setFilters={(filters) => setFilters(filters as AgentActionFilters)}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

