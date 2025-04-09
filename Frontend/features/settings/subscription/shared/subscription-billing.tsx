import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { StripeData } from "@/types/stripe"
import { UserInfo } from "@/types/user"
import { CheckBadgeIcon } from "@heroicons/react/24/outline"
import { differenceInMinutes, format } from "date-fns"
import { HelpCircleIcon } from "lucide-react"
import React from "react"

export default function SubscriptionBilling({
  user,
  stripeData,
}: {
  user: UserInfo
  stripeData: StripeData
}) {
  const totalAmount =
    stripeData.items.reduce(
      (acc, item) => acc + item.amount * item.quantity,
      0
    ) / 100

  const now = new Date()
  const sunday = new Date(now)
  sunday.setDate(now.getDate() - now.getDay()) // Get last Sunday
  sunday.setHours(0, 0, 0, 0)
  const nextSunday = new Date(sunday)
  nextSunday.setDate(sunday.getDate() + 7)

  let weeklyUsageMinutes = user.agentRuntimeSessions
    .filter((session) => {
      return (
        session.endTime.getTime() >= sunday.getTime() &&
        session.endTime.getTime() < nextSunday.getTime()
      )
    })
    .reduce((acc, session) => acc + session.loggedMinutes, 0)

  // if there is a current ongoing session, add that to the weekly usage
  if (user.ongoingAgentRuntimeSessions.length > 0) {
    const ongoingUsageMinutes = user.ongoingAgentRuntimeSessions.reduce(
      (acc, session) =>
        acc + differenceInMinutes(new Date(), session.startTime),
      0
    )
    weeklyUsageMinutes += ongoingUsageMinutes
  }

  return (
    <div className="flex flex-col gap-6 rounded-md border p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-medium">Billing</h2>
        <p className="text-muted-foreground text-sm">
          Here you can manage your billing details.
        </p>
      </div>
      <div className="animate-fade-in flex flex-col gap-1">
        {stripeData.type === "hourly" && (
          <div className="flex flex-row justify-between gap-2">
            <p className="text-sm font-medium">Next Billing Date</p>
            <p className="text-sm">
              {format(new Date(stripeData.items[0].period_end), "MM/dd/yyyy")}
            </p>
          </div>
        )}
        <div className="flex flex-row justify-between gap-2">
          <p className="text-sm font-medium">Accumulated Cost</p>
          <p className="text-sm">${totalAmount.toFixed(2)}</p>
        </div>
      </div>
      {stripeData.type === "hourly" && (
        <div className="animate-fade-in flex flex-col gap-2">
          <div className="flex flex-row justify-between gap-2">
            <div className="flex flex-row items-center gap-1">
              <p className="text-xs">Weekly Usage Hours</p>
              <Tooltip>
                <TooltipTrigger asChild>
                  <HelpCircleIcon className="text-muted-foreground hover:text-foreground h-4 w-4" />
                </TooltipTrigger>
                <TooltipContent>
                  Calculated based on a 7 day window from last Sunday to next
                  Sunday ({format(sunday, "MMM. do")} -{" "}
                  {format(nextSunday, "MMM. do")})
                </TooltipContent>
              </Tooltip>
            </div>
            <span className="group relative">
              <p className="pointer-events-none text-xs opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-hover:delay-100">
                {weeklyUsageMinutes} / 2400 minutes
              </p>
              <p className="absolute top-0 right-0 text-xs transition-opacity delay-100 duration-200 group-hover:opacity-0 group-hover:delay-0">
                {(weeklyUsageMinutes / 60).toFixed(2)} / 40
              </p>
            </span>
          </div>
          <Progress value={(weeklyUsageMinutes / 2400) * 100} />
        </div>
      )}
      <Separator />
      {stripeData.items.length > 0 ? (
        <div className="animate-fade-in flex flex-col gap-4">
          {stripeData.type === "hourly" ? (
            <p className="text-md font-medium">Current Invoice</p>
          ) : (
            <p className="text-md font-medium">Upcoming Charges</p>
          )}
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-10 gap-2 text-sm font-medium">
              <p className="col-span-4">Plan</p>
              <p className="col-span-3">Price x Quantity</p>
              <p className="col-span-3 flex justify-end">Billing Date</p>
            </div>
            {stripeData.items.map((item, index) => (
              <div key={index} className="grid grid-cols-10 gap-2 text-sm">
                {item.amount === 28.33 ? (
                  <p className="col-span-4 flex items-center gap-1">
                    {item.description}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <HelpCircleIcon className="text-muted-foreground hover:text-foreground h-4 w-4" />
                      </TooltipTrigger>
                      <TooltipContent>
                        Usage is not reported in the invoice until the agent is
                        next stopped.
                      </TooltipContent>
                    </Tooltip>
                  </p>
                ) : (
                  <p className="col-span-4">{item.description}</p>
                )}
                <p className="col-span-3">
                  <span>
                    $
                    {item.amount === 28.33
                      ? "0.283"
                      : (item.amount / 100).toFixed(2)}
                  </span>
                  <span> x {item.quantity}</span>
                </p>
                <p className="col-span-3 flex justify-end">
                  {format(new Date(item.period_end), "MM/dd/yyyy")}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-4 pb-2">
          <CheckBadgeIcon className="text-success h-10 w-10" />
          <p className="text-md font-medium">No upcoming Charges</p>
        </div>
      )}
    </div>
  )
}
