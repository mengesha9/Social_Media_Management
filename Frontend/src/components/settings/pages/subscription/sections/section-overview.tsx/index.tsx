import { Button } from "@/components/ui/button"
import SectionWrapper from "../ui/section-wrapper"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import Stripe from "stripe"
import { Invoice } from "@/lib/database/subscription/types"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { useState } from "react"
import { format } from "date-fns"
import { renewSubscription } from "@/features/stripe/stripe"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const MONTHLY_PRICE_ID = process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID

if (!MONTHLY_PRICE_ID) {
  throw new Error("MONTHLY_PRICE_ID is not set")
}

export default function SectionOverview({
  user,
  invoice,
  runningAgents,
  onCancel,
  handleRenewMonthly,
}: {
  user: UserInfo
  invoice: Invoice
  runningAgents: string[]
  onCancel: () => Promise<void>
  handleRenewMonthly: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const hasCancelledMonthly =
    user.plan === "monthly" &&
    user.subscriptions.find(
      (sub) =>
        sub.subscriptionStatus === "canceled" &&
        sub.priceId === MONTHLY_PRICE_ID
    )

  const totalAmount =
    invoice.items.reduce((acc, item) => acc + item.amount * item.quantity, 0) /
    100

  return (
    <SectionWrapper className="p-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <p className="text-md font-medium">Current Plan</p>
          <div className="rounded-md bg-black p-2 py-1">
            <p className="text-white text-xs font-medium">
              {user.plan === "hourly" && "Basic"}
              {user.plan === "monthly" && "Growth"}
            </p>
          </div>
        </div>
        <h2 className="text-3xl font-medium">
          {user.plan === "hourly" && "Basic (Hourly)"}
          {user.plan === "monthly" && "Growth (Monthly)"}
        </h2>
      </div>
      {user.plan !== "free" && (
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2 rounded-md border border-gray-200 p-4">
            <p className="text-sm text-gray-500">Total Cost</p>
            <h5 className="text-2xl font-medium flex flex-row items-start">
              <span className="text-sm pt-1">$</span>
              {totalAmount.toFixed(2)}
            </h5>
          </div>
          {user.agentLimit && (
            <div className="flex flex-col gap-2 rounded-md border border-gray-200 p-4">
              <p className="text-sm text-gray-500">Running Agents</p>
              <h5 className="text-2xl font-medium">
                {runningAgents.length} / {user.agentLimit}
              </h5>
            </div>
          )}
        </div>
      )}

      {(user.plan === "monthly" || user.plan === "hourly") && (
        <>
          {hasCancelledMonthly ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-gray-500">
                Your subscription was cancelled on{" "}
                {format(
                  new Date(
                    user.subscriptions.find(
                      (sub) =>
                        sub.subscriptionStatus === "canceled" &&
                        sub.priceId === MONTHLY_PRICE_ID
                    )?.canceledAt || new Date()
                  ),
                  "MMMM do, yyyy"
                )}
                . You will lose access to the Growth plan and any additional
                agents on{" "}
                {format(
                  new Date(
                    user.subscriptions.find(
                      (sub) =>
                        sub.subscriptionStatus === "canceled" &&
                        sub.priceId === MONTHLY_PRICE_ID
                    )?.periodEnd || new Date()
                  ),
                  "MMMM do, yyyy"
                )}
              </p>
              <Button
                className="w-fit"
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
                  className="w-fit"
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
                  {user.plan === "hourly"
                    ? "This action cannot be undone. This will cancel your subscription immediately."
                    : `Your subscription will not renew. You will still have access to the Growth plan until ${format(new Date(invoice.items.find((item) => item.description === "Growth Plan")?.period_end || new Date()), "MM/dd/yyyy")}. After that date, you will lose access to the Growth plan and any additional agents you may have subscribed to. This action can be undone before ${format(new Date(invoice.items.find((item) => item.description === "Growth Plan")?.period_end || new Date()), "MM/dd/yyyy")}.`}
                </AlertDialogDescription>
                <AlertDialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>
                    Go Back
                  </Button>
                  {runningAgents.length > 0 && user.plan === "hourly" ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>
                          <Button variant="destructive" disabled>
                            Cancel Subscription
                          </Button>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        You have {runningAgents.length} agent
                        {runningAgents.length === 1 ? "" : "s"} running. Please
                        stop them before cancelling your subscription.
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    <Button
                      variant="destructive"
                      onClick={async () => {
                        setLoading(true)
                        await onCancel()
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
        </>
      )}
    </SectionWrapper>
  )
}
