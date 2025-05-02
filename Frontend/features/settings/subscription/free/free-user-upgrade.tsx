"use client"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useToast } from "@/hooks/use-toast"
import { upgradeSubscription } from "@/mutations/stripe/stripe-client"
import { UserInfo } from "@/types/user"
import React, { useState } from "react"

export default function FreeUserUpgrade({ user }: { user: UserInfo }) {
  const { toast } = useToast()
  const [loading, setLoading] = useState<"HOURLY" | "MONTHLY" | null>(null)
  const handleUpgradeSubscription = async (newPlan: "HOURLY" | "MONTHLY") => {
    setLoading(newPlan)
    const { error } = await upgradeSubscription(newPlan, user.plan)
    if (error) {
      toast({
        title: "Error",
        description: error,
      })
    }
    setLoading(null)
  }
  if (!user.emailVerified) {
    return (
      <div className="flex gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button variant="outline" size="sm" disabled>
                Upgrade to Growth Plan
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>Please verify your email to upgrade</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button variant="primary" size="sm" disabled>
                Upgrade to Enterprise Plan
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>Please verify your email to upgrade</p>
          </TooltipContent>
        </Tooltip>
      </div>
    )
  }
  return (
    <div className="flex gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => handleUpgradeSubscription("HOURLY")}
        loading={loading === "HOURLY"}
        disabled={loading === "MONTHLY"}
      >
        Upgrade to Growth Plan
      </Button>

      <Button
        variant="primary"
        size="sm"
        onClick={() => handleUpgradeSubscription("MONTHLY")}
        loading={loading === "MONTHLY"}
        disabled={loading === "HOURLY"}
      >
        Upgrade to Enterprise Plan
      </Button>
    </div>
  )
}
