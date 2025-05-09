import {
  AlertDialog,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogTrigger,
  AlertDialogCancel,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { PRICE_IDS } from "@/constants/stripe"
import { UserInfo } from "@/types/user"
import { format } from "date-fns"
import {
  AlertTriangle,
  CalendarIcon,
  ClockIcon,
  UserIcon,
  UserPlusIcon,
} from "lucide-react"
import React, { useState } from "react"

export default function SubscriptionAgents({
  user,
  onNewAgent,
  onCancelAgent,
  onRenewAgent,
}: {
  user: UserInfo
  onNewAgent: () => void
  onCancelAgent: (id: string) => void
  onRenewAgent: (id: string) => void
}) {
  const [loadingState, setLoadingState] = useState("")
  const [isOpen, setIsOpen] = useState("")
  const hasCancelledMonthly = user.subscriptions.find(
    (sub) =>
      sub.priceId === PRICE_IDS.MONTHLY && sub.subscriptionStatus === "canceled"
  )

  return (
    <div className="animate-fade-in flex flex-col gap-2 rounded-md border p-2 md:gap-6 md:p-4">
      <div className="flex flex-col gap-1 max-md:px-2 max-md:pt-2">
        <h2 className="text-lg font-medium">Agent Management</h2>
        <p className="text-muted-foreground text-sm">
          Here you can manage how many agents will auto-renew at the end of
          their billing period.
        </p>
      </div>
      <div className="bg-card-background flex gap-2 rounded-md border p-2 max-md:flex-col md:items-center md:justify-between md:gap-4 md:p-4">
        <div className="flex flex-col gap-2 max-md:px-2 max-md:pt-2">
          <div className="flex flex-row items-center gap-2">
            <UserPlusIcon className="text-muted-foreground h-5 w-5" />
            <p className="font-medium">Extra Agents</p>
          </div>
          <p className="text-muted-foreground text-sm">
            {user.agentLimit - 1} extra agent
            {user.agentLimit - 1 > 1 ? "s" : ""} will auto-renew next billing
            cycle
          </p>
        </div>
        {hasCancelledMonthly ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <div>
                <Button disabled variant="primary" className="w-fit">
                  Add agent
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>
                You must reactivate your monthly subscription first to add an
                extra agent.
              </p>
            </TooltipContent>
          </Tooltip>
        ) : (
          <>
            {user.agentLimit >= 5 ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div>
                    <Button
                      disabled
                      variant="primary"
                      className="w-fit max-md:w-full"
                    >
                      Add agent
                    </Button>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>You can add up to 4 additional agents.</p>
                </TooltipContent>
              </Tooltip>
            ) : (
              <Button
                variant="primary"
                onClick={async () => {
                  setLoadingState("newAgent")
                  await onNewAgent()
                  setLoadingState("")
                }}
                loading={loadingState === "newAgent"}
                disabled={loadingState !== ""}
                className="w-fit max-md:w-full"
              >
                Add agent
              </Button>
            )}
          </>
        )}
      </div>
      <div className="flex flex-col gap-2">
        {user.subscriptions
          .filter(
            (subscription) =>
              subscription.priceId === PRICE_IDS.ADDITIONAL_AGENT
          )
          .map((subscription) => (
            <div
              key={subscription.subscriptionId}
              className={`flex items-center gap-1.5 rounded-md border p-2 md:gap-2 md:p-4 ${subscription.subscriptionStatus === "canceled" ? "bg-secondary" : "bg-card-background"}`}
            >
              <div className="flex gap-2 max-md:w-full max-md:flex-col md:w-64 md:items-center md:gap-4">
                <div className="flex flex-row items-center justify-between gap-2">
                  <div
                    className={`${subscription.subscriptionStatus === "canceled" ? "border-destructive-border text-destructive" : "text-muted-foreground"} bg-background flex rounded-md border p-2`}
                  >
                    <UserIcon className="h-6 w-6" />
                  </div>
                  <div className="md:hidden">
                    <CancelAgentDialog
                      isOpen={isOpen}
                      setIsOpen={setIsOpen}
                      hasCancelledMonthly={hasCancelledMonthly ? false : true}
                      loadingState={loadingState}
                      setLoadingState={setLoadingState}
                      onRenewAgent={onRenewAgent}
                      onCancelAgent={onCancelAgent}
                      subscriptionId={subscription.subscriptionId}
                      subscriptionStatus={subscription.subscriptionStatus}
                      periodEnd={subscription.periodEnd.toISOString()}
                    />
                  </div>
                </div>
                <div className="flex justify-between gap-4">
                  <div className="flex flex-col md:w-64">
                    <p
                      className={`${subscription.subscriptionStatus === "canceled" ? "text-destructive" : "text-muted-foreground"} flex flex-row items-center gap-1 text-sm leading-none`}
                    >
                      <ClockIcon className="h-4 w-4" />
                      {subscription.subscriptionStatus === "canceled"
                        ? "Will end on"
                        : "Will auto-renew on"}
                    </p>
                    <p className="font-medium">
                      {format(
                        new Date(subscription.periodEnd),
                        "MMMM do, yyyy"
                      )}
                    </p>
                  </div>
                  <div className="flex flex-col max-md:items-end md:hidden">
                    <p className="text-muted-foreground flex flex-row items-center gap-1 text-sm leading-none">
                      <CalendarIcon className="h-4 w-4" />
                      Agent added on
                    </p>
                    <p className="font-medium">
                      {format(
                        new Date(subscription.createdAt),
                        "MMMM do, yyyy"
                      )}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex flex-col max-md:hidden">
                <p className="text-muted-foreground flex flex-row items-center gap-1 text-sm leading-none">
                  <CalendarIcon className="h-4 w-4" />
                  Agent added on
                </p>
                <p className="font-medium">
                  {format(new Date(subscription.createdAt), "MMMM do, yyyy")}
                </p>
              </div>

              <div className="ml-auto max-md:hidden">
                <CancelAgentDialog
                  isOpen={isOpen}
                  setIsOpen={setIsOpen}
                  hasCancelledMonthly={hasCancelledMonthly ? false : true}
                  loadingState={loadingState}
                  setLoadingState={setLoadingState}
                  onRenewAgent={onRenewAgent}
                  onCancelAgent={onCancelAgent}
                  subscriptionId={subscription.subscriptionId}
                  subscriptionStatus={subscription.subscriptionStatus}
                  periodEnd={subscription.periodEnd.toISOString()}
                />
              </div>
            </div>
          ))}
      </div>
    </div>
  )
}

const CancelAgentDialog = ({
  isOpen,
  setIsOpen,
  hasCancelledMonthly,
  loadingState,
  setLoadingState,
  onRenewAgent,
  onCancelAgent,
  subscriptionId,
  subscriptionStatus,
  periodEnd,
}: {
  isOpen: string
  setIsOpen: (isOpen: string) => void
  hasCancelledMonthly: boolean
  loadingState: string
  setLoadingState: (loadingState: string) => void
  onRenewAgent: (subscriptionId: string) => void
  onCancelAgent: (subscriptionId: string) => void
  subscriptionId: string
  subscriptionStatus: string
  periodEnd: string
}) => {
  return (
    <AlertDialog open={isOpen === subscriptionId}>
      {subscriptionStatus === "canceled" ? (
        <>
          {hasCancelledMonthly ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button disabled variant="outline" className="w-fit">
                    Reactivate agent
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  You must reactivate your monthly subscription first to
                  reactivate this agent.
                </p>
              </TooltipContent>
            </Tooltip>
          ) : (
            <Button
              variant="outline"
              className="w-fit"
              loading={loadingState === subscriptionId}
              disabled={loadingState !== ""}
              onClick={async () => {
                setLoadingState(subscriptionId)
                await onRenewAgent(subscriptionId)
                setLoadingState("")
              }}
            >
              Reactivate agent
            </Button>
          )}
        </>
      ) : (
        <AlertDialogTrigger asChild>
          <Button
            variant="destructive-outline"
            className="w-fit"
            loading={loadingState === subscriptionId}
            disabled={loadingState !== ""}
            onClick={() => setIsOpen(subscriptionId)}
          >
            Cancel agent
          </Button>
        </AlertDialogTrigger>
      )}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex flex-row items-center gap-2">
            <AlertTriangle className="h-6 w-6" /> Are you sure?
          </AlertDialogTitle>
          <AlertDialogDescription>
            You will still be able to use this extra agent until{" "}
            {format(new Date(periodEnd), "MMMM do, yyyy")}. Your subscription
            will not renew on that date, and you will lose access to the
            additional agent. This can be undone at any time before{" "}
            {format(new Date(periodEnd), "MMMM do, yyyy")}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button variant="outline" onClick={() => setIsOpen("")}>
              Go back
            </Button>
          </AlertDialogCancel>

          <Button
            variant="destructive"
            loading={loadingState === subscriptionId}
            onClick={async () => {
              setLoadingState(subscriptionId)
              await onCancelAgent(subscriptionId)
              setLoadingState("")
              setIsOpen("")
            }}
          >
            Cancel agent
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
