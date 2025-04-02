import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import { ActionTypeOption } from "./operation-type-filter"
import { CheckIcon, ClockIcon, XIcon } from "lucide-react"

export default function OperationApprovedFilter() {
  const { filters, handleFiltersChange } = useAgentAnalytics()
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm font-medium">Filter by approval status</p>
      <div className="flex flex-wrap gap-2">
        <ActionTypeOption
          value="approved"
          checked={filters.approvedStates.includes("approved")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                approvedStates: [...filters.approvedStates, "approved"],
              })
            } else {
              handleFiltersChange({
                ...filters,
                approvedStates: filters.approvedStates.filter(
                  (state) => state !== "approved"
                ),
              })
            }
          }}
        >
          <CheckIcon /> Approved
        </ActionTypeOption>
        <ActionTypeOption
          value="rejected"
          checked={filters.approvedStates.includes("rejected")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                approvedStates: [...filters.approvedStates, "rejected"],
              })
            } else {
              handleFiltersChange({
                ...filters,
                approvedStates: filters.approvedStates.filter(
                  (state) => state !== "rejected"
                ),
              })
            }
          }}
        >
          <XIcon /> Rejected
        </ActionTypeOption>
        <ActionTypeOption
          value="pending"
          checked={filters.approvedStates.includes("pending")}
          onChange={(e) => {
            if (e) {
              handleFiltersChange({
                ...filters,
                approvedStates: [...filters.approvedStates, "pending"],
              })
            } else {
              handleFiltersChange({
                ...filters,
                approvedStates: filters.approvedStates.filter(
                  (state) => state !== "pending"
                ),
              })
            }
          }}
        >
          <ClockIcon /> Pending
        </ActionTypeOption>
      </div>
    </div>
  )
}
