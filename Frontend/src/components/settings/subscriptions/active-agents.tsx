import { getUsersRunningAgents } from "@/lib/database/agents/getUserRunningAgents"
import {
  IncreaseAgentLimitButton,
  UpgradeToMonthlyButton,
} from "./subscription-interactive"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { Skeleton } from "@/components/ui/skeleton"
export const ActiveAgents = async ({
  user,
  plan,
}: {
  user: UserInfo
  plan: "monthly" | "hourly"
}) => {
  const activeAgents = await getUsersRunningAgents(user.id)
  if (activeAgents.error) {
    return (
      <div className="py-2 px-4 rounded bg-gray-50 border border-gray-200 flex flex-col gap-4">
        <div className="flex items-baseline gap-4">
          <p className="text-2xl font-bold">{user.agentLimit}</p>
          <p className="text-sm text-muted-foreground">
            Maximum running agents
          </p>
        </div>
        {plan === "monthly" && (
          <IncreaseAgentLimitButton
            email={user.email}
            customerId={user.stripeCustomerId}
          />
        )}
        {plan === "hourly" && (
          <UpgradeToMonthlyButton
            email={user.email}
            userId={user.id}
            currentSubscriptionId={user.stripeSubscriptionId!}
            currentCustomerId={user.stripeCustomerId!}
          />
        )}
      </div>
    )
  }
  return (
    <div className="py-2 px-4 rounded bg-gray-50 border border-gray-200 flex flex-col gap-4">
      <div className="flex items-baseline gap-4">
        <p className="text-2xl font-bold">
          {activeAgents.data.length}/{user.agentLimit}
        </p>
        <p className="text-sm text-muted-foreground">Maximum running agents</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">Want more agents?</p>
        {plan === "monthly" && (
          <IncreaseAgentLimitButton
            email={user.email}
            customerId={user.stripeCustomerId}
          />
        )}
        {plan === "hourly" && (
          <UpgradeToMonthlyButton
            email={user.email}
            userId={user.id}
            currentSubscriptionId={user.stripeSubscriptionId!}
            currentCustomerId={user.stripeCustomerId!}
          />
        )}
      </div>
    </div>
  )
}

export const ActiveAgentsSkeleton = ({
  plan,
}: {
  plan: "monthly" | "hourly"
}) => {
  return (
    <div className="py-2 px-4 rounded bg-gray-50 border border-gray-200 flex flex-col gap-2">
      <div className="flex items-baseline gap-4">
        <Skeleton className="w-10 h-8" />
        <Skeleton className="w-32 h-4" />
      </div>
      {plan === "hourly" && (
        <div className="flex flex-col gap-2">
          <Skeleton className="w-32 h-4" />
          <Skeleton className="w-48 h-8" />
        </div>
      )}
    </div>
  )
}
