"use client"
import { Button } from "@/components/ui/button"
import { upgradeSubscription } from "@/mutations/stripe/stripe-client"
import { UserInfo } from "@/types/user"
import React from "react"

export default function FreeUserUpgrade({ user }: { user: UserInfo }) {
  return (
    <div className="flex gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => upgradeSubscription("HOURLY", user.plan)}
      >
        Upgrade to Basic Plan
      </Button>

      <Button
        variant="primary"
        size="sm"
        onClick={() => upgradeSubscription("MONTHLY", user.plan)}
      >
        Upgrade to Growth Plan
      </Button>
    </div>
  )
}
