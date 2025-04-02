import { Button } from "@/components/ui/button"
import { Plan, PlanName } from "@/features/subscription/constants"
import { cn } from "@/lib/utils"
import { ClockIcon, RocketLaunchIcon } from "@heroicons/react/24/outline"
import { CheckIcon, StarIcon } from "lucide-react"
import SectionWrapper from "../ui/section-wrapper"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Tooltip } from "@/components/ui/tooltip"

export default function SectionSubscription({
  user,
  upgradeToHourly,
  upgradeToMonthly,
  runningAgents,
}: {
  user: UserInfo
  upgradeToHourly: () => Promise<void>
  upgradeToMonthly: () => Promise<void>
  runningAgents: string[]
}) {
  const planClasses = {
    free: {
      bg: "bg-green-50",
      iconBg: "bg-green-400/30",
      text: "text-green-500",
    },
    hourly: {
      bg: "bg-blue-50",
      iconBg: "bg-blue-400/30",
      text: "text-blue-500",
    },
    monthly: {
      bg: "bg-purple-50",
      iconBg: "bg-purple-400/30",
      text: "text-purple-500",
    },
  }[user.plan]

  return (
    <SectionWrapper className="overflow-hidden gap-0">
      <div
        className={cn(
          "flex items-center gap-4 p-4 border-b border-gray-200",
          planClasses.bg
        )}
      >
        <div className={cn("rounded-full p-2", planClasses.iconBg)}>
          <StarIcon className={cn("h-6 w-6 stroke-[1.5]", planClasses.text)} />
        </div>
        <h2 className="text-2xl font-medium">
          {user.plan === "free" && "Free plan"}
          {user.plan === "hourly" && "Basic plan"}
          {user.plan === "monthly" && "Growth plan"}
        </h2>
      </div>
      <div className="flex flex-col gap-5 p-4 py-5">
        <p className="text-sm text-gray-500">
          The Growth Plan is our most popular plan, designed for teams that need
          more agents.
        </p>
        {user.plan !== "free" && (
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-3 rounded-md border border-gray-200 p-4">
              <div className="flex items-center gap-2">
                <RocketLaunchIcon className="h-4 w-4 text-gray-500" />
                <h3 className="text-sm font-medium text-gray-700">
                  Running agents
                </h3>
              </div>
              <p className="text-xl font-medium text-gray-900">
                5<span className="text-sm text-gray-500"> Up to</span>
              </p>
            </div>
            <div className="flex flex-col gap-3 rounded-md border border-gray-200 p-4">
              <div className="flex items-center gap-2">
                <ClockIcon className="h-4 w-4 text-gray-500" />
                <h3 className="text-sm font-medium text-gray-700">Hours</h3>
              </div>
              <p className="text-xl font-medium text-gray-900">Unlimited</p>
            </div>
          </div>
        )}
        {user.plan !== "monthly" && (
          <div className="flex flex-col gap-3">
            {user.plan !== "hourly" && (
              <div className="flex flex-col gap-3 rounded-md border border-gray-200 p-4">
                <h4 className="text-sm font-medium text-gray-900">
                  Basic (Hourly)
                </h4>
                <ul className="flex flex-col gap-2">
                  <li className="flex items-center gap-2 text-sm">
                    <CheckIcon className="h-3 w-3 text-gray-500" />
                    Deploy one agent
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckIcon className="h-3 w-3 text-gray-500" />
                    Capped at 40 hours per week
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckIcon className="h-3 w-3 text-gray-500" />
                    Save up to 3 templates
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckIcon className="h-3 w-3 text-gray-500" />
                    Any platform of your choice
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckIcon className="h-3 w-3 text-gray-500" />
                    Freaky fast support
                  </li>
                </ul>
              </div>
            )}
            <div className="flex flex-col gap-3 rounded-md border border-gray-200 p-4">
              <h4 className="text-sm font-medium text-gray-900">
                Growth (Monthly)
              </h4>
              <ul className="flex flex-col gap-2">
                <li className="flex items-center gap-2 text-sm">
                  <CheckIcon className="h-3 w-3 text-gray-500" />
                  Deploy unlimited agents
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <CheckIcon className="h-3 w-3 text-gray-500" />
                  24/7 uncapped usage
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <CheckIcon className="h-3 w-3 text-gray-500" />
                  Advanced analytics
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <CheckIcon className="h-3 w-3 text-gray-500" />
                  Lead generation
                </li>
                <li className="flex items-center gap-2 text-sm">
                  <CheckIcon className="h-3 w-3 text-gray-500" />
                  Slack Connect priority support
                </li>
              </ul>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          {user.plan === "free" && (
            <Button variant="outline" size="sm" onClick={upgradeToHourly}>
              Upgrade to Basic Plan
            </Button>
          )}
          {(user.plan === "free" || user.plan === "hourly") && (
            <>
              {user.plan === "hourly" && runningAgents.length > 0 ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div>
                      <Button variant="primary" size="sm" disabled>
                        Upgrade to Growth Plan
                      </Button>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    You have {runningAgents.length} agent
                    {runningAgents.length === 1 ? "" : "s"} running. Please stop
                    them before upgrading to the Growth plan.
                  </TooltipContent>
                </Tooltip>
              ) : (
                <Button variant="primary" size="sm" onClick={upgradeToMonthly}>
                  Upgrade to Growth Plan
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </SectionWrapper>
  )
}
