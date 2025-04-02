import { Button } from "@/components/ui/button"
import { FilterXIcon } from "lucide-react"
import OperationTypeFilter from "./operation-type-filter"
import { useAgentAnalytics } from "@/hooks/use-agent-analytics"
import OperationApprovedFilter from "./operation-approved-filter"
import OperationDateFilter from "./operation-date-filter"

export default function AgentActivityFilters() {
  const { handleFiltersChange } = useAgentAnalytics()
  const handleClearFilters = () => {
    handleFiltersChange({
      actionType: ["like", "reply", "post", "repost"],
      approvedStates: ["approved", "rejected", "pending"],
      dateRange: {
        from: undefined,
        to: undefined,
      },
    })
  }
  return (
    <div className="flex flex-col border gap-4 border-gray-200 rounded-lg p-4">
      <OperationTypeFilter />
      <OperationApprovedFilter />
      <OperationDateFilter />
      <Button className="mt-4" variant="outline" onClick={handleClearFilters}>
        <FilterXIcon className="w-4 h-4" />
        Clear filters
      </Button>
    </div>
  )
}
