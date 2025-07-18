import React from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { Loader2Icon, CheckCircleIcon, FilterIcon } from "lucide-react"
import ErrorItem from "./error-item"
import ErrorFilters from "./error-filters"

export default function AnalyticsErrors() {
  const { isErrorLoading, errors } = useAgentAnalytics()
  
  return (
    <div className="flex flex-col gap-4 pb-4 lg:flex-row">
      <div className="order-2 flex flex-grow flex-col gap-4 px-4 pt-4 lg:order-1">
        {isErrorLoading ? (
          <div className="flex w-full items-center justify-center py-12">
            <Loader2Icon className="text-muted-foreground size-10 animate-spin" />
          </div>
        ) : errors.length > 0 ? (
          <ErrorList />
        ) : (
          <NoErrorsMessage />
        )}
      </div>
      <div className="order-1 lg:order-2">
        <ErrorFilters />
      </div>
    </div>
  )
}

const ErrorList = () => {
  const { errors } = useAgentAnalytics()
  return (
    <div className="flex flex-col gap-4">
      {errors.map((error) => (
        <ErrorItem key={error.id} error={error} />
      ))}
    </div>
  )
}

const NoErrorsMessage = () => {
  const { errorFilters, errorData } = useAgentAnalytics()
  const hasActiveFilters = errorFilters.level.length > 0 || errorFilters.startDate || errorFilters.endDate
  const totalErrorCount = (errorData.errorCount || 0) + (errorData.warningCount || 0) + (errorData.infoCount || 0)

  return (
    <div className="flex w-full flex-col items-center justify-center py-12 gap-4">
      {hasActiveFilters ? (
        <>
          <FilterIcon className="text-muted-foreground size-12" />
          <div className="text-center">
            <p className="text-muted-foreground text-lg mb-1">No errors match your filters</p>
            <p className="text-muted-foreground text-sm">
              {totalErrorCount > 0 
                ? `There are ${totalErrorCount} total errors. Try adjusting your filters.`
                : "Your agent has no errors logged."}
            </p>
          </div>
        </>
      ) : (
        <>
          <CheckCircleIcon className="text-muted-foreground size-12" />
          <div className="text-center">
            <p className="text-muted-foreground text-lg mb-1">No errors found</p>
            <p className="text-muted-foreground text-sm">Your agent is running smoothly!</p>
          </div>
        </>
      )}
    </div>
  )
}
