"use client"
import { CheckIcon, StarIcon } from "lucide-react"
import { UserInfo } from "@/types/user"
import { upgradeSubscription } from "@/mutations/stripe/stripe-client"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { useState } from "react"
interface FreeUserSubscriptionProps {
  user: UserInfo
}

export default function FreeUserSubscription({
  user,
}: FreeUserSubscriptionProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const handleUpgradeSubscription = async () => {
    setLoading(true)
    const { error } = await upgradeSubscription("MONTHLY", user.plan)
    if (error) {
      toast({
        title: "Error",
        description: error,
      })
    }
    setLoading(false)
  }
  return (
    <div className="rounded-md border">
      <div className="flex items-center gap-4 rounded-t-md border-b bg-blue-50 p-4">
        <div className="rounded-full bg-blue-400/30 p-2">
          <StarIcon className="h-6 w-6 stroke-[1.5] text-blue-500" />
        </div>
        <h2 className="text-2xl font-medium">Hourly plan</h2>
      </div>
      <div className="flex flex-col gap-5 p-4 py-5">
        <p className="text-muted-foreground text-sm">
          The Growth Plan is our most popular plan, designed for teams that need
          more agents.
        </p>

        <div className="flex flex-col gap-3 rounded-md border p-4">
          <h4 className="text-sm font-medium text-gray-900">
            Growth (Monthly)
          </h4>
          <ul className="flex flex-col gap-2">
            <li className="flex items-center gap-2 text-sm">
              <CheckIcon className="text-muted-foreground h-3 w-3" />
              Deploy unlimited agents
            </li>
            <li className="flex items-center gap-2 text-sm">
              <CheckIcon className="text-muted-foreground h-3 w-3" />
              24/7 uncapped usage
            </li>
            <li className="flex items-center gap-2 text-sm">
              <CheckIcon className="text-muted-foreground h-3 w-3" />
              Advanced analytics
            </li>
            <li className="flex items-center gap-2 text-sm">
              <CheckIcon className="text-muted-foreground h-3 w-3" />
              Lead generation
            </li>
            <li className="flex items-center gap-2 text-sm">
              <CheckIcon className="text-muted-foreground h-3 w-3" />
              Slack Connect priority support
            </li>
          </ul>
        </div>

        <Button
          variant="primary"
          size="sm"
          className="w-fit"
          onClick={handleUpgradeSubscription}
          loading={loading}
        >
          Upgrade to Growth Plan
        </Button>
      </div>
    </div>
  )
}
