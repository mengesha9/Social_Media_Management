"use client"

import React from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { AgentErrorFilters } from "../../analytics-provider"
import ActionDateFilter from "../timeline/filters/action-date-filter"
import ErrorSeverityFilter from "./error-severity-filter"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

export default function ErrorFilters() {
  const { errorData } = useAgentAnalytics()
  return (
    <div className="sticky top-4 mt-4 mr-4 flex h-fit w-125 flex-shrink-0 flex-col gap-4 rounded-lg border p-4">
      <div className="flex flex-wrap gap-1">
        {errorData.errorCount === undefined ? (
          <Skeleton className="h-4 w-12" />
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="text-destructive-foreground border-destructive-border bg-destructive-background flex h-fit items-center gap-1 rounded-full border px-2 py-0.5">
                <div className="bg-destructive size-2 rounded-full" />
                <span className="text-sm leading-none font-medium">
                  {errorData.errorCount}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent variant="outline">
              {errorData.errorCount} severe errors
            </TooltipContent>
          </Tooltip>
        )}
        {errorData.warningCount === undefined ? (
          <Skeleton className="h-4 w-12" />
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="text-warning-foreground border-warning-border bg-warning-background flex h-fit items-center gap-1 rounded-full border px-2 py-0.5">
                <div className="bg-warning size-2 rounded-full" />
                <span className="text-sm leading-none font-medium">
                  {errorData.warningCount}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent variant="outline">
              {errorData.warningCount} warnings
            </TooltipContent>
          </Tooltip>
        )}
        {errorData.infoCount === undefined ? (
          <Skeleton className="h-4 w-12" />
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="text-muted-foreground bg-muted flex h-fit items-center gap-1 rounded-full border px-2 py-0.5">
                <div className="bg-muted-foreground size-2 rounded-full" />
                <span className="text-sm leading-none font-medium">
                  {errorData.infoCount}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent variant="outline">
              {errorData.infoCount} messages
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <ErrorSeverityFilter />
      <ErrorDateWrapper />
    </div>
  )
}

const ErrorDateWrapper = () => {
  const { errorFilters, setErrorFilters } = useAgentAnalytics()
  return (
    <ActionDateFilter
      filters={errorFilters}
      setFilters={(filters) => setErrorFilters(filters as AgentErrorFilters)}
    />
  )
}
