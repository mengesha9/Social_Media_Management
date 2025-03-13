import Logo from "@/components/interface/logo/logo"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { HoursUsed } from "./hours-used"
import { ActiveAgents } from "./active-agents"
import { Suspense } from "react"
import { ActiveAgentsSkeleton } from "./active-agents"
import { HoursUsedSkeleton } from "./hours-used"
import {
  StripeBillBreakdown,
  StripeBillBreakdownSkeleton,
} from "./hourly/stripe-bill-breakdown"
import { CancelHourlyButton } from "./subscription-interactive"

export const HourlySubscriptionView = ({ user }: { user: UserInfo }) => {
  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-2">
          <Logo type="general" size="sm" />
          <div className="flex flex-col">
            <p className="text-xl font-medium">Squib Basic</p>
            <p className="text-sm text-gray-500">
              You are currently on the hourly plan
            </p>
          </div>
        </div>
        <CancelHourlyButton subscriptionId={user.stripeSubscriptionId!} />
        <div className="flex items-stretch gap-2">
          <Suspense
            fallback={
              <ActiveAgentsSkeleton plan={user.plan as "monthly" | "hourly"} />
            }
          >
            <ActiveAgents
              user={user}
              plan={user.plan as "monthly" | "hourly"}
            />
          </Suspense>

          <Suspense
            fallback={
              <HoursUsedSkeleton plan={user.plan as "monthly" | "hourly"} />
            }
          >
            <HoursUsed user={user} plan={user.plan as "monthly" | "hourly"} />
          </Suspense>
        </div>
      </div>
      <Suspense fallback={<StripeBillBreakdownSkeleton />}>
        <StripeBillBreakdown user={user} />
      </Suspense>
    </>
  )
}
