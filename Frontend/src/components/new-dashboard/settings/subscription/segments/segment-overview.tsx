import SegmentCard from "@/components/new-dashboard/cards/segment-card"
import { Button } from "@/components/new-dashboard/ui/button"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { formatCurrency } from "@/new-src/utils/helper"

const MONTHLY_PRICE_ID = process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID

if (!MONTHLY_PRICE_ID) {
  throw new Error("MONTHLY_PRICE_ID is not set")
}

export default function SegmentOverview({
  planLabel,
  totalAmount,
  runningAgents,
  user,
  onCancel,
  onResubscribe,
}: {
  planLabel: string
  totalAmount: number
  runningAgents: number
  user: UserInfo
  onCancel: () => Promise<void>
  onResubscribe: () => Promise<void>
}) {
  const isMonthly = user.plan === "monthly"
  const isHourly = user.plan === "hourly"

  const hasCancelledMonthly =
    user.plan === "monthly" &&
    user.subscriptions.find(
      (sub) =>
        sub.subscriptionStatus === "canceled" &&
        sub.priceId === MONTHLY_PRICE_ID
    )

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
        {user.agentLimit && (
          <div className="flex flex-col gap-3 flex-1 border border-gray-200 rounded-md p-4">
            <p className="text-sm text-gray-500">Running Agents</p>
            <p className="text-3xl font-medium">
              {runningAgents} / {user.agentLimit}
            </p>
          </div>
        )}
      </div>
      {(isMonthly || isHourly) && !hasCancelledMonthly && (
        <div className="flex flex-row gap-4 mt-2">
          <Button variant="destructive-outline" size="sm" onClick={onCancel}>
            Cancel Subscription
          </Button>
        </div>
      )}
      {hasCancelledMonthly && (
        <div className="flex flex-row gap-4 mt-2">
          <Button size="sm" onClick={onResubscribe}>
            Resubscribe
          </Button>
        </div>
      )}
    </SegmentCard>
  )
}
