"use client"

import { Button } from "@/components/ui/button"
import {
  CalendarIcon,
  ClockIcon,
  UserIcon,
  UserPlusIcon,
} from "@heroicons/react/24/outline"
import { useState } from "react"
import SectionWrapper from "../ui/section-wrapper"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { format } from "date-fns"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogHeader,
  AlertDialogTrigger,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"
import { AlertTriangle } from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const AGENT_PRICE_ID = process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID
const MONTHLY_PRICE_ID = process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID

if (!AGENT_PRICE_ID) {
  throw new Error("AGENT_PRICE_ID is not set")
}
if (!MONTHLY_PRICE_ID) {
  throw new Error("MONTHLY_PRICE_ID is not set")
}

export default function SectionAgents({
  user,
  onAddExtraAgent,
  handleCancelAgent,
  handleRenewAgent,
}: {
  user: UserInfo
  onAddExtraAgent: () => Promise<void>
  handleCancelAgent: (id: string) => Promise<void>
  handleRenewAgent: (id: string) => Promise<void>
}) {
  const [loadingState, setLoadingState] = useState("")
  const [isOpen, setIsOpen] = useState("")

  const hasCancelledMonthly = user.subscriptions.find(
    (sub) =>
      sub.priceId === MONTHLY_PRICE_ID && sub.subscriptionStatus === "canceled"
  )

  console.log(user.subscriptions)

  return (
    <SectionWrapper className="p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-medium">Agent Management</h2>
        <p className="text-sm text-gray-500">
          Here you can manage how many agents will auto-renew at the end of
          their billing period.
        </p>
      </div>
      <div className="flex flex-row justify-between items-center gap-4 border border-gray-200 rounded-md p-4 bg-gray-50">
        <div className="flex flex-col gap-2">
          <div className="flex flex-row items-center gap-2">
            <UserPlusIcon className="h-5 w-5 text-gray-500" />
            <p className="text-mg font-medium">Extra Agents</p>
          </div>
          <p className="text-sm text-gray-500">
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
                    <Button disabled variant="primary" className="w-fit">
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
                onClick={() => onAddExtraAgent()}
                className="w-fit"
              >
                Add agent
              </Button>
            )}
          </>
        )}
      </div>
      <div className="flex flex-col gap-2">
        {user.subscriptions
          .filter((subscription) => subscription.priceId === AGENT_PRICE_ID)
          .map((subscription) => (
            <div
              key={subscription.subscriptionId}
              className="flex items-center gap-2 border border-gray-200 rounded-md p-4 bg-gray-50"
            >
              <div className="flex flex-row items-center gap-4 w-64">
                <div
                  className={`${subscription.subscriptionStatus === "canceled" ? "border-red-400 text-red-400" : "text-muted-foreground"} flex border p-2 rounded-md bg-background`}
                >
                  <UserIcon className="h-6 w-6" />
                </div>
                <div className="flex flex-col w-64">
                  <p
                    className={`${subscription.subscriptionStatus === "canceled" ? "text-red-400" : "text-muted-foreground"} flex flex-row items-center gap-1 text-sm leading-none`}
                  >
                    <ClockIcon className="h-4 w-4" />
                    {subscription.subscriptionStatus === "canceled"
                      ? "Will end on"
                      : "Will auto-renew on"}
                  </p>
                  <p className="font-medium">
                    {format(new Date(subscription.periodEnd), "MMMM do, yyyy")}
                  </p>
                </div>
              </div>
              <div className="flex flex-col">
                <p className="flex flex-row items-center gap-1 text-sm text-muted-foreground leading-none">
                  <CalendarIcon className="h-4 w-4" />
                  Agent added on
                </p>
                <p className="font-medium">
                  {format(new Date(subscription.createdAt), "MMMM do, yyyy")}
                </p>
              </div>
              <div className="ml-auto">
                <AlertDialog open={isOpen === subscription.subscriptionId}>
                  {subscription.subscriptionStatus === "canceled" ? (
                    <>
                      {hasCancelledMonthly ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div>
                              <Button
                                disabled
                                variant="outline"
                                className="w-fit"
                              >
                                Reactivate agent
                              </Button>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>
                              You must reactivate your monthly subscription
                              first to reactivate this agent.
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        <Button
                          variant="outline"
                          className="w-fit"
                          loading={loadingState === subscription.subscriptionId}
                          onClick={async () => {
                            setLoadingState(subscription.subscriptionId)
                            await handleRenewAgent(subscription.subscriptionId)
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
                        loading={loadingState === subscription.subscriptionId}
                        onClick={() => setIsOpen(subscription.subscriptionId)}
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
                        {format(
                          new Date(subscription.periodEnd),
                          "MMMM do, yyyy"
                        )}
                        . Your subscription will not renew on that date, and you
                        will lose access to the additional agent. This can be
                        undone at any time before{" "}
                        {format(
                          new Date(subscription.periodEnd),
                          "MMMM do, yyyy"
                        )}
                        .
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
                        loading={loadingState === subscription.subscriptionId}
                        onClick={async () => {
                          setLoadingState(subscription.subscriptionId)
                          await handleCancelAgent(subscription.subscriptionId)
                          setLoadingState("")
                          setIsOpen("")
                        }}
                      >
                        Cancel agent
                      </Button>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          ))}
      </div>
    </SectionWrapper>
  )
}
