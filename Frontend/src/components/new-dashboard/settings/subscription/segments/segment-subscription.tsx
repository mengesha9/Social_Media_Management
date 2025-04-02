import SegmentCard from "@/components/new-dashboard/cards/segment-card"
import { Button } from "@/components/new-dashboard/ui/button"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { BotIcon, CheckIcon, ClockIcon, StarIcon } from "lucide-react"
import { planName } from "../subscription-management"

const subscriptionClasses: Record<
  planName,
  { bg: string; icon: string; iconBg: string }
> = {
  free: {
    bg: "bg-green-100",
    icon: "text-green-500",
    iconBg: "bg-green-200",
  },
  hourly: {
    bg: "bg-blue-100",
    icon: "text-blue-500",
    iconBg: "bg-blue-200",
  },
  monthly: {
    bg: "bg-purple-100",
    icon: "text-purple-500",
    iconBg: "bg-purple-200",
  },
}

export default function SegmentSubscription({
  user,
  planName,
  planLabel,
  message,
  weeklyHours,
  onUpdate,
}: {
  user: UserInfo
  planName: planName
  planLabel: string
  message: string
  weeklyHours?: number
  onUpdate: (plan: "HOURLY" | "MONTHLY") => void
}) {
  const name = `${planLabel} Plan`

  return (
    <SegmentCard className="pb-4">
      <div
        className={`flex flex-row gap-3 items-center p-4 border-b border-gray-200 ${subscriptionClasses[planName].bg}`}
      >
        <div
          className={`flex flex-row items-center justify-center w-10 h-10 rounded-full ${subscriptionClasses[planName].iconBg}`}
        >
          <StarIcon
            className={`w-6 h-6 ${subscriptionClasses[planName].icon} stroke-2`}
          />
        </div>
        <h2 className="text-xl font-medium">{name}</h2>
      </div>
      <div className="flex flex-col gap-2 px-4">
        <p className="text-md text-gray-700">{message}</p>
      </div>
      {planName !== "free" && (
        <div className="flex flex-row gap-4 px-4">
          <div className="flex flex-col gap-3 flex-1 border border-gray-200 rounded-md p-4">
            <div className="flex flex-row gap-2 items-center">
              <BotIcon className="w-4 h-4 text-gray-500" />
              <p className="text-sm text-gray-500">Running Agents</p>
            </div>
            <p className="text-3xl font-medium">
              {user.agentLimit} <span className="text-sm text-gray-500">Maximum</span>
            </p>
          </div>
          <div className="flex flex-col gap-3 flex-1 border border-gray-200 rounded-md p-4">
            <div className="flex flex-row gap-2 items-center">
              <ClockIcon className="w-4 h-4 text-gray-500" />
              <p className="text-sm text-gray-500">Hours</p>
            </div>
            <p className="text-3xl font-medium">
              {planName === "hourly" ? (
                <>
                  {weeklyHours}{" "}
                  <span className="text-sm text-gray-500">Hours</span>
                </>
              ) : (
                "Unlimited"
              )}
            </p>
          </div>
        </div>
      )}
      {planName !== "monthly" && (
        <div className="grid grid-cols-2 gap-4 px-4">
          {planName === "free" && (
            <>
              <div className="flex flex-col gap-4 p-4 border border-gray-200 rounded-md bg-white col-span-1">
                <div className="flex flex-col gap-1">
                  <h5 className="text-md font-medium">Basic Plan (Hourly)</h5>
                  <p className="text-sm text-gray-500">
                    $50/month plus $17 per hour for 2 agents.
                  </p>
                </div>
                <ul className="space-y-3">
                  <li className="flex flex-row gap-2 items-center">
                    <CheckIcon className="w-3 h-3 text-gray-600" />
                    <p className="text-xs text-gray-700">Deploy two agent</p>
                  </li>
                  <li className="flex flex-row gap-2 items-center">
                    <CheckIcon className="w-3 h-3 text-gray-600" />
                    <p className="text-xs text-gray-700">
                      Run agent up to 40 hrs/week (9am-5pm)
                    </p>
                  </li>
                  <li className="flex flex-row gap-2 items-center">
                    <CheckIcon className="w-3 h-3 text-gray-600" />
                    <p className="text-xs text-gray-700">Freaky fast support</p>
                  </li>
                  <li className="flex flex-row gap-2 items-center">
                    <CheckIcon className="w-3 h-3 text-gray-600" />
                    <p className="text-xs text-gray-700">
                      Free onboarding and integration
                    </p>
                  </li>
                </ul>
              </div>
              <div className="col-span-1" />
            </>
          )}

          <div className="flex flex-col gap-4 p-4 border border-gray-200 rounded-md bg-white col-span-1">
            <div className="flex flex-col gap-1">
              <h5 className="text-md font-medium">Growth Plan (Monthly)</h5>
              <p className="text-sm text-gray-500">
                Initial payment of $2,000. Then $750 per additional agent.
              </p>
            </div>
            <ul className="space-y-3">
              <li className="flex flex-row gap-2 items-center">
                <CheckIcon className="w-3 h-3 text-gray-600" />
                <p className="text-xs text-gray-700">Deploy unlimited agents</p>
              </li>
              <li className="flex flex-row gap-2 items-center">
                <CheckIcon className="w-3 h-3 text-gray-600" />
                <p className="text-xs text-gray-700">24/7 uncapped usage</p>
              </li>
              <li className="flex flex-row gap-2 items-center">
                <CheckIcon className="w-3 h-3 text-gray-600" />
                <p className="text-xs text-gray-700">Advanced analytics</p>
              </li>
              <li className="flex flex-row gap-2 items-center">
                <CheckIcon className="w-3 h-3 text-gray-600" />
                <p className="text-xs text-gray-700">Lead generation</p>
              </li>
              <li className="flex flex-row gap-2 items-center">
                <CheckIcon className="w-3 h-3 text-gray-600" />
                <p className="text-xs text-gray-700">
                  Slack Connect priority support
                </p>
              </li>
            </ul>
          </div>
        </div>
      )}

      <div className="flex flex-row gap-4 px-4 mt-4">
        {planName === "free" && (
          <Button variant="outline" onClick={() => onUpdate("HOURLY")}>
            Upgrade to Basic Plan
          </Button>
        )}
        {planName !== "monthly" && (
          <Button onClick={() => onUpdate("MONTHLY")}>
            Upgrade to Growth Plan
          </Button>
        )}
      </div>
    </SegmentCard>
  )
}
