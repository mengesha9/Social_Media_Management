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
              level: prev.level.includes("error")
                ? prev.level.filter((type) => type !== "error")
                : [...prev.level, "error"],
            }))
          }}
          isActive={errorFilters.level.includes("error")}
        />
        <ActionTypeToggle
          icon={<TriangleAlertIcon className="size-3.5" />}
          label="Warnings"
          onClick={() => {
            setErrorFilters((prev) => ({
              ...prev,
              level: prev.level.includes("warn")
                ? prev.level.filter((type) => type !== "warn")
                : [...prev.level, "warn"],
            }))
          }}
          isActive={errorFilters.level.includes("warn")}
        />
        <ActionTypeToggle
          icon={<InfoIcon className="size-3.5" />}
          label="Info"
          onClick={() => {
            setErrorFilters((prev) => ({
              ...prev,
              level: prev.level.includes("info")
                ? prev.level.filter((type) => type !== "info")
                : [...prev.level, "info"],
            }))
          }}
          isActive={errorFilters.level.includes("info")}
        />
        <ActionTypeToggle
          icon={<InfoIcon className="size-3.5" />}
          label="Other"
          onClick={() => {
            setErrorFilters((prev) => ({
              ...prev,
              level: prev.level.includes("other")
                ? prev.level.filter((type) => type !== "other")
                : [...prev.level, "other"],
            }))
          }}
          isActive={errorFilters.level.includes("other")}
        />
      </div>
    </div>
  )
}
