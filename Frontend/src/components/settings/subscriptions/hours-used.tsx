import { getUserHoursUsed } from "@/lib/database/metrics/getUserHoursUsed"
import { UpgradeToMonthlyButton } from "./subscription-interactive"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { Skeleton } from "@/components/ui/skeleton"

export const HoursUsed = async ({
  user,
  plan,
}: {
  user: UserInfo
  plan: "monthly" | "hourly"
}) => {
  const hoursUsed = await getUserHoursUsed(user.id, "month")

  if (hoursUsed.error) {
    return <div>Error fetching hours used</div>
  }
  return (
    <div className="py-2 px-4 rounded bg-gray-50 border border-gray-200 flex flex-col gap-2">
      <div className="flex items-baseline gap-4">
        <p className="text-2xl font-bold">{hoursUsed.data}</p>
        <p className="text-sm text-muted-foreground">Hours used this month</p>
      </div>
      {plan === "hourly" && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">Want more hours?</p>
          <UpgradeToMonthlyButton
            email={user.email}
            userId={user.id}
            currentSubscriptionId={user.stripeSubscriptionId!}
            currentCustomerId={user.stripeCustomerId}
          />
        </div>
      )}
    </div>
  )
}

export const HoursUsedSkeleton = ({ plan }: { plan: "monthly" | "hourly" }) => {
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
