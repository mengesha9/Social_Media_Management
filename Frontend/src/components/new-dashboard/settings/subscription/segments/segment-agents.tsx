import SegmentCard from "@/components/new-dashboard/cards/segment-card"
import { Button } from "@/components/new-dashboard/ui/button"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { formatDate } from "@/new-src/utils/helper"
import { BotIcon } from "lucide-react"

const AGENT_PRICE_ID = process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID

export function SegmentAgents({
  user,
  onPurchaseAgent,
  onCancelAgent,
  onRenewAgent,
}: {
  user: UserInfo
  onPurchaseAgent: () => void
  onCancelAgent: (subscriptionId: string) => void
  onRenewAgent: (subscriptionId: string) => void
}) {
  const extraAgentSubscriptions = user.subscriptions.filter(
    (subscription) => subscription.priceId === AGENT_PRICE_ID
  )

  return (
    <SegmentCard className="p-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">Agents Management</h3>
        <p className="text-sm text-gray-500">
          Here you can manage how many agents will auto-renew at the end of your
          billing cycle.
        </p>
      </div>
      <div className="flex flex-row justify-between items-center border border-gray-200 rounded-md p-4 bg-gray-50">
        <div className="flex flex-col gap-1">
          <div className="flex flex-row gap-2 items-center">
            <BotIcon className="w-4 h-4" />
            <h4 className="text-md font-medium">Extra Agents</h4>
          </div>
          <p className="text-sm text-gray-500">
            {extraAgentSubscriptions.length} extra agent will auto-renew next
            billing cycle
          </p>
        </div>
        <Button size="sm" onClick={onPurchaseAgent}>
          Purchase Agent
        </Button>
      </div>
      <div className="flex flex-col gap-3">
        {extraAgentSubscriptions.map((subscription, index) => (
          <div
            className="flex flex-row justify-between gap-2 items-center border border-gray-200 rounded-md px-3 py-2"
            key={index}
          >
            <div className="flex flex-row gap-6 items-center">
              <div className="flex items-center justify-center w-10 h-10 rounded-md bg-gray-50 border border-gray-200">
                <BotIcon className="w-6 h-6" />
              </div>
              <div className="flex flex-row items-center gap-2 border border-gray-200 rounded-md px-3 py-2">
                <p className="text-xs text-gray-500">Purchased On: </p>
                <p className="text-xs font-medium">
                  {formatDate(new Date(subscription.createdAt))}
                </p>
              </div>
              <div className="flex flex-row items-center gap-2 border border-gray-200 rounded-md px-3 py-2">
                <p className="text-xs text-gray-500">
                  {subscription.subscriptionStatus === "canceled"
                    ? "Expires On: "
                    : "Renews On: "}
                </p>
                <p className="text-xs font-medium">
                  {formatDate(new Date(subscription.periodEnd))}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant={
                subscription.subscriptionStatus === "canceled"
                  ? "destructive-outline"
                  : "outline"
              }
              onClick={() =>
                subscription.subscriptionStatus === "canceled"
                  ? onRenewAgent(subscription.subscriptionId)
                  : onCancelAgent(subscription.subscriptionId)
              }
            >
              {subscription.subscriptionStatus === "canceled"
                ? "Reactivate"
                : "Cancel"}
            </Button>
          </div>
        ))}
      </div>
    </SegmentCard>
  )
}
