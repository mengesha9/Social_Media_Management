import SegmentCard from "@/components/new-dashboard/cards/segment-card"
import { Button } from "@/components/new-dashboard/ui/button"
import { formatCurrency } from "@/new-src/utils/helper"

export default function SegmentOverview({
  planLabel,
  totalAmount,
  runningAgents,
  totalAgents,
}: {
  planLabel: string
  totalAmount: number
  runningAgents: number
  totalAgents: number
}) {
  return (
    <SegmentCard className="p-4">
      <div className="flex gap-3 items-center">
        <p className="text-md font-medium">Current Plan</p>
        <div className="flex flex-row py-1 px-2 rounded-md bg-black w-fit">
          <span className="text-xs font-medium text-white">{planLabel}</span>
        </div>
      </div>
      <div className="flex flex-row gap-4">
        <div className="flex flex-col gap-3 flex-1 border border-gray-200 rounded-md p-4">
          <p className="text-sm text-gray-500">Total Cost</p>
          <p className="text-3xl font-medium">{formatCurrency(totalAmount)}</p>
        </div>
        <div className="flex flex-col gap-3 flex-1 border border-gray-200 rounded-md p-4">
          <p className="text-sm text-gray-500">Running Agents</p>
          <p className="text-3xl font-medium">
            {runningAgents} / {totalAgents}
          </p>
        </div>
      </div>
      <div className="flex flex-row gap-4 mt-2">
        <Button variant="destructive-outline" size="sm">
          Cancel Subscription
        </Button>
      </div>
    </SegmentCard>
  )
}
