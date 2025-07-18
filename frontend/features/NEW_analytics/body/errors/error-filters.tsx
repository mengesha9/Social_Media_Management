"use client"

import React, { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { AgentErrorFilters } from "../../analytics-provider"
import ActionDateFilter from "../timeline/filters/action-date-filter"
import ErrorSeverityFilter from "./error-severity-filter"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Button } from "@/components/ui/button"
import { Trash2Icon } from "lucide-react"
import { deleteAllAgentLogs } from "@/mutations/analytics/deleteAllAgentLogs"
import { toast } from "@/utils/toast"

export default function ErrorFilters() {
  const { errorData, errors, setErrors, errorFilters, agentData } = useAgentAnalytics()
  const [isClearingAll, setIsClearingAll] = useState(false)
  
  const handleClearAll = async () => {
    setIsClearingAll(true)
    try {
      await deleteAllAgentLogs(agentData.id, {
        level: errorFilters.level.length > 0 ? errorFilters.level : undefined
      })
      setErrors([])
      toast({
        title: "Success",
        description: "All errors have been cleared",
      })
    } catch (error) {
      console.error("Failed to clear errors:", error)
      toast({
        title: "Failed to clear errors",
        description: "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsClearingAll(false)
    }
  }
  
  return (
    <div className="mx-4 mt-4 flex h-fit flex-col gap-4 rounded-lg border p-4 lg:sticky lg:top-4 lg:mr-4 lg:w-125 lg:flex-shrink-0">
      <div className="flex flex-wrap gap-1">
        {errorData.errorCount === undefined ? (
          <Skeleton className="h-4 w-12" />
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="text-destructive-foreground border-destructive-border bg-destructive-background flex h-fit items-center gap-1 rounded-full border px-2 py-0.5">
                <div className="bg-destructive size-2 rounded-full" />
                <span className="text-sm leading-none font-medium">{errorData.errorCount}</span>
              </span>
            </TooltipTrigger>
            <TooltipContent variant="outline">{errorData.errorCount} severe errors</TooltipContent>
          </Tooltip>
        )}
        {errorData.warningCount === undefined ? (
          <Skeleton className="h-4 w-12" />
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="text-warning-foreground border-warning-border bg-warning-background flex h-fit items-center gap-1 rounded-full border px-2 py-0.5">
                <div className="bg-warning size-2 rounded-full" />
                <span className="text-sm leading-none font-medium">{errorData.warningCount}</span>
              </span>
            </TooltipTrigger>
            <TooltipContent variant="outline">{errorData.warningCount} warnings</TooltipContent>
          </Tooltip>
        )}
        {errorData.infoCount === undefined ? (
          <Skeleton className="h-4 w-12" />
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="text-muted-foreground bg-muted flex h-fit items-center gap-1 rounded-full border px-2 py-0.5">
                <div className="bg-muted-foreground size-2 rounded-full" />
                <span className="text-sm leading-none font-medium">{errorData.infoCount}</span>
              </span>
            </TooltipTrigger>
            <TooltipContent variant="outline">{errorData.infoCount} messages</TooltipContent>
          </Tooltip>
        )}
      </div>

      <ErrorSeverityFilter />
      <ErrorDateWrapper />
      
      {errors.length > 0 && (
        <Button 
          variant="outline" 
          onClick={handleClearAll}
          loading={isClearingAll}
          className="w-full"
        >
          <Trash2Icon className="size-4 mr-2" />
          Clear {errorFilters.level.length > 0 ? "Filtered" : "All"} Errors ({errors.length})
        </Button>
      )}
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
