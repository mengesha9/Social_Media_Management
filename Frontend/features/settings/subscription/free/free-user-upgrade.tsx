"use client"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useToast } from "@/hooks/use-toast"
import { upgradeSubscription } from "@/mutations/stripe/stripe-client"
import { sendEnterpriseNotification } from "@/mutations/user/enterpriseNotification"
import { UserInfo } from "@/types/user"
import { useState } from "react"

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

  const handleUpgradeToEnterprise = async () => {
    window.open("https://cal.com/team/squib/demo", "_blank")

    try {
      await sendEnterpriseNotification()
    } catch (error) {
      console.error(error)
    }

    toast({
      title: "Upgrade to Enterprise Plan",
      description: "Please contact us to upgrade to the Enterprise Plan",
    })
  }

  if (!user.emailVerified) {
    return (
      <div className="flex gap-2 max-md:flex-col">
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button
                className="max-md:w-full"
                variant="outline"
                size="sm"
                disabled
              >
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
              <Button
                className="max-md:w-full"
                variant="primary"
                size="sm"
                disabled
              >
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
    <div className="flex gap-2 max-md:flex-col">
      <Button
        variant="outline"
        className="max-md:w-full"
        size="sm"
        onClick={() => handleUpgradeSubscription("MONTHLY")}
        loading={loading === "MONTHLY"}
      >
        Upgrade to Growth Plan
      </Button>

      <Button
        className="max-md:w-full"
        variant="primary"
        size="sm"
        onClick={handleUpgradeToEnterprise}
      >
        Upgrade to Enterprise Plan
      </Button>
    </div>
  )
}
