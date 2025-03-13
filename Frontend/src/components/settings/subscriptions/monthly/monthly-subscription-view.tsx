import Logo from "@/components/interface/logo/logo"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { Suspense } from "react"
import { StripeSubscriptionList } from "./stripe-subscription-list"
import { ActiveAgentsSkeleton } from "../active-agents"
import { ActiveAgents } from "../active-agents"
import { HoursUsedSkeleton } from "../hours-used"
import { HoursUsed } from "../hours-used"

export const MonthlySubscriptionView = ({ user }: { user: UserInfo }) => {
  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-2">
          <Logo type="general" size="sm" />
          <div className="flex flex-col">
            <p className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-tr from-[#787287] to-[#6e43dc]">
              Squib Growth
            </p>
            <p className="text-sm text-gray-500">
              You are currently on the monthly plan
            </p>
          </div>
        </div>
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
        <StripeSubscriptionList userId={user.id} />
      </div>
    </>
  )
}
