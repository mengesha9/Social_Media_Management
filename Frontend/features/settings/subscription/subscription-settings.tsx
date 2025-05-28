import { Separator } from "@/components/ui/separator"
import { UserInfo } from "@/types/user"
import React from "react"
import FreeUserSubscription from "./free/free-user-subscription"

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
        <FreeUserSubscription user={user} />
      ) : (
        <p>Not implemented yet, we need flowglad</p>
        // <PaidUserSubscription user={user} />
      )}
    </div>
  )
}
