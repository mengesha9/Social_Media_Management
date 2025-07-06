import React from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { Loader2Icon } from "lucide-react"
import ErrorItem from "./error-item"
import ErrorFilters from "./error-filters"

export default function AnalyticsErrors() {
  const { isErrorLoading, errors } = useAgentAnalytics()
  return (
    <div className="flex gap-4 pb-4">
      <div className="flex flex-grow flex-col gap-4 px-4 pt-4">
        {isErrorLoading ? (
          <div className="flex w-full items-center justify-center py-12">
            <Loader2Icon className="text-muted-foreground size-10 animate-spin" />
          </div>
        ) : errors.length > 0 ? (
          <ErrorList />
        ) : (
          <div className="flex w-full items-center justify-center py-12">
            <p className="text-muted-foreground">No logs found</p>
          </div>
        )}
      </div>
      <ErrorFilters />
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
