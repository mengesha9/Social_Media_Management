import { Separator } from "@/components/ui/separator"
import { UserInfo } from "@/types/user"
import HourlyUserUpgrade from "./paid/hourly-user-upgrade"

export default function SubscriptionSettings({ user }: { user: UserInfo }) {
  return (
    <div className="mt-6 flex flex-col gap-4">
      <div className="flex flex-col">
        <h2 className="text-2xl font-medium">Subscription settings</h2>
        <p className="text-muted-foreground text-sm">
          Manage your subscription plan, billing details, and agent allocation
        </p>
      </div>
      <Separator />
      {user.plan === "free" ? (
        <HourlyUserUpgrade user={user} />
      ) : (
        <p>Not implemented yet, we need flowglad</p>
        // <PaidUserSubscription user={user} />
      )}
    </div>
  )
}
