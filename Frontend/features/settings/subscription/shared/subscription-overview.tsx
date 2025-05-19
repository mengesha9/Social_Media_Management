"use client"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { PRICE_IDS } from "@/constants/stripe"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { StripeData } from "@/types/stripe"
import { UserInfo } from "@/types/user"
import { format } from "date-fns"
import { useState } from "react"

export default function SubscriptionOverview({
  user,
  stripeData,
  handleRenewMonthly,
  handleCancel,
}: {
  user: UserInfo
  stripeData: StripeData
  handleRenewMonthly: () => Promise<void>
  handleCancel: () => Promise<void>
}) {
  const { agentStatus } = useAgentStatus()

  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const hasCancelledMonthly =
    user.plan === "monthly" &&
    user.subscriptions.find(
      (sub) =>
        sub.subscriptionStatus === "canceled" &&
        sub.priceId === PRICE_IDS.MONTHLY
    )

  const totalAmount =
    stripeData.items.reduce(
      (acc, item) => acc + item.amount * item.quantity,
      0
    ) / 100

  return (
    <div className="flex flex-col gap-4 rounded-md border p-2 md:gap-6 md:p-4">
      <div className="flex flex-col gap-3 max-md:px-2 max-md:pt-2">
        <div className="flex items-center gap-2">
          <p className="text-md font-medium">Current Plan</p>
          <div className="bg-foreground rounded-md p-2 py-1">
            <p className="text-background animate-fade-in text-xs font-medium">
              {/* {user.plan === "hourly" && "Basic"}
              {user.plan === "monthly" && "Growth"} */}
              Growth
            </p>
          </div>
        </div>
        <h2 className="animate-fade-in text-2xl font-medium md:text-3xl">
          {/* {user.plan === "hourly" && "Basic (Hourly)"}
          {user.plan === "monthly" && "Growth (Monthly)"} */}
          Growth (Monthly)
        </h2>
      </div>
      <div className="grid grid-cols-2 gap-2 md:gap-4">
        <div className="flex flex-col gap-2 rounded-md border p-4">
          <p className="text-sm text-gray-500">Total Cost</p>
          <h5 className="flex flex-row items-start text-2xl font-medium">
            <span className="pt-1 text-sm">$</span>
            <span className="animate-fade-in">{totalAmount.toFixed(2)}</span>
          </h5>
        </div>
        {user.agentLimit && (
          <div className="flex flex-col gap-2 rounded-md border p-4">
            <p className="text-sm text-gray-500">Running Agents</p>
            <h5 className="animate-fade-in text-2xl font-medium">
              {agentStatus.length} / {user.agentLimit}
            </h5>
          </div>
        )}
      </div>
      {hasCancelledMonthly ? (
        <div className="animate-fade-in flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">
            Your subscription was cancelled on{" "}
            {format(
              new Date(
                user.subscriptions.find(
                  (sub) =>
                    sub.subscriptionStatus === "canceled" &&
                    sub.priceId === PRICE_IDS.MONTHLY
                )?.canceledAt || new Date()
              ),
              "MMMM do, yyyy"
            )}
            . You will lose access to the Growth plan and any additional agents
            on{" "}
            {format(
              new Date(
                user.subscriptions.find(
                  (sub) =>
                    sub.subscriptionStatus === "canceled" &&
                    sub.priceId === PRICE_IDS.MONTHLY
                )?.periodEnd || new Date()
              ),
              "MMMM do, yyyy"
            )}
          </p>
          <Button
            className="w-full md:w-fit"
            size="sm"
            loading={loading}
            onClick={async () => {
              setLoading(true)
              await handleRenewMonthly()
              setLoading(false)
            }}
          >
            Reactivate Subscription
          </Button>
        </div>
      ) : (
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogTrigger asChild>
            <Button
              onClick={() => setOpen(true)}
              variant="destructive-outline"
              className="w-full md:w-fit"
              loading={loading}
              size="sm"
            >
              Cancel Subscription
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            </AlertDialogHeader>
            <AlertDialogDescription>
              {/* {user.plan === "hourly"
                ? "This action cannot be undone. This will cancel your subscription immediately."
                : `Your subscription will not renew. You will still have access to the Growth plan until ${format(new Date(stripeData.items.find((item) => item.description === "Growth Plan")?.period_end || new Date()), "MM/dd/yyyy")}. After that date, you will lose access to the Growth plan and any additional agents you may have subscribed to. This action can be undone before ${format(new Date(stripeData.items.find((item) => item.description === "Growth Plan")?.period_end || new Date()), "MM/dd/yyyy")}.`} */}
              Your subscription will not renew. You will still have access to
              the Growth plan until{" "}
              {format(
                new Date(
                  stripeData.items.find(
                    (item) => item.description === "Growth Plan"
                  )?.period_end || new Date()
                ),
                "MM/dd/yyyy"
              )}
              . After that date, you will lose access to the Growth plan and any
              additional agents you may have subscribed to. This action can be
              undone before{" "}
              {format(
                new Date(
                  stripeData.items.find(
                    (item) => item.description === "Growth Plan"
                  )?.period_end || new Date()
                ),
                "MM/dd/yyyy"
              )}
              .
            </AlertDialogDescription>
            <AlertDialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Go Back
              </Button>
              {agentStatus.length > 0 && user.plan === "hourly" ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div>
                      <Button variant="destructive" disabled>
                        Cancel Subscription
                      </Button>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    You have {agentStatus.length} agent
                    {agentStatus.length === 1 ? "" : "s"} running. Please stop
                    them before cancelling your subscription.
                  </TooltipContent>
                </Tooltip>
              ) : (
                <Button
                  variant="destructive"
                  onClick={async () => {
                    setLoading(true)
                    await handleCancel()
                    setLoading(false)
                    setOpen(false)
                  }}
                  loading={loading}
                >
                  Cancel Subscription
                </Button>
              )}
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}
