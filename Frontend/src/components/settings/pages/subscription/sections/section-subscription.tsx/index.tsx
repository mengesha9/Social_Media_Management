import { Button } from "@/components/ui/button"
import { Plan, PlanName } from "@/features/subscription/constants"
import { cn } from "@/lib/utils"
import { ClockIcon, RocketLaunchIcon } from "@heroicons/react/24/outline"
import { CheckIcon, StarIcon } from "lucide-react"
import SectionWrapper from "../ui/section-wrapper"

export default function SectionSubscription({
  catalog,
  onUpgrade,
}: {
  catalog: Plan
  onUpgrade: (plan: PlanName) => Promise<void>
}) {
  const planClasses = {
    free: {
      bg: "bg-green-50",
      iconBg: "bg-green-400/30",
      text: "text-green-500",
    },
    basic: {
      bg: "bg-blue-50",
      iconBg: "bg-blue-400/30",
      text: "text-blue-500",
    },
    growth: {
      bg: "bg-purple-50",
      iconBg: "bg-purple-400/30",
      text: "text-purple-500",
    },
  }[catalog.name]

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
          {catalog.name.charAt(0).toUpperCase() + catalog.name.slice(1)} Plan
        </h2>
      </div>
      <div className="flex flex-col gap-5 p-4 py-5">
        <p className="text-sm text-gray-500">
          The Growth Plan is our most popular plan, designed for teams that need
          more agents.
        </p>
        {catalog.name !== "free" && (
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-3 rounded-md border border-gray-200 p-4">
              <div className="flex items-center gap-2">
                <RocketLaunchIcon className="h-4 w-4 text-gray-500" />
                <h3 className="text-sm font-medium text-gray-700">Agents</h3>
              </div>
              <p className="text-xl font-medium text-gray-900">
                {catalog.name === "growth" ? "Unlimited" : catalog.maxAgents}{" "}
                {catalog.name !== "growth" && (
                  <span className="text-sm text-gray-500">Limit</span>
                )}
              </p>
            </div>
            <div className="flex flex-col gap-3 rounded-md border border-gray-200 p-4">
              <div className="flex items-center gap-2">
                <ClockIcon className="h-4 w-4 text-gray-500" />
                <h3 className="text-sm font-medium text-gray-700">Hours</h3>
              </div>
              <p className="text-xl font-medium text-gray-900">
                {catalog.name === "growth"
                  ? "Unlimited"
                  : catalog.maxWeeklyHours}{" "}
                {catalog.name !== "growth" && (
                  <span className="text-sm text-gray-500">Limit</span>
                )}
              </p>
            </div>
          </div>
        )}
        {catalog.name !== "growth" && (
          <div className="flex flex-col gap-3">
            {catalog.name !== "basic" && (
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
          {catalog.name === "free" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onUpgrade("basic")}
            >
              Upgrade to Basic Plan
            </Button>
          )}
          {(catalog.name === "free" || catalog.name === "basic") && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onUpgrade("growth")}
            >
              Upgrade to Growth Plan
            </Button>
          )}
        </div>
      </div>
    </SectionWrapper>
  )
}
