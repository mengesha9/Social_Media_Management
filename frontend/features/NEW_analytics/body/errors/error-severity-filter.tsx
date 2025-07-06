import React from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { ActionTypeToggle } from "../timeline/filters/action-type-filter"
import { InfoIcon, TriangleAlertIcon, XSquareIcon } from "lucide-react"

export default function ErrorSeverityFilter() {
  const { errorFilters, setErrorFilters } = useAgentAnalytics()
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium">Only show...</span>
      <div className="flex flex-wrap gap-2">
        <ActionTypeToggle
          icon={<XSquareIcon className="size-3.5" />}
          label="Errors"
          onClick={() => {
            setErrorFilters((prev) => ({
              ...prev,
              severity: prev.severity.includes("error")
                ? prev.severity.filter((type) => type !== "error")
                : [...prev.severity, "error"],
            }))
          }}
          isActive={errorFilters.severity.includes("error")}
        />
        <ActionTypeToggle
          icon={<TriangleAlertIcon className="size-3.5" />}
          label="Warnings"
          onClick={() => {
            setErrorFilters((prev) => ({
              ...prev,
              severity: prev.severity.includes("warning")
                ? prev.severity.filter((type) => type !== "warning")
                : [...prev.severity, "warning"],
            }))
          }}
          isActive={errorFilters.severity.includes("warning")}
        />
        <ActionTypeToggle
          icon={<InfoIcon className="size-3.5" />}
          label="Info"
          onClick={() => {
            setErrorFilters((prev) => ({
              ...prev,
              severity: prev.severity.includes("info")
                ? prev.severity.filter((type) => type !== "info")
                : [...prev.severity, "info"],
            }))
          }}
          isActive={errorFilters.severity.includes("info")}
        />
      </div>
    </div>
  )
}
