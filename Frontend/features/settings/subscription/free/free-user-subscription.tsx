import { CheckIcon, StarIcon } from "lucide-react"
import { UserInfo } from "@/types/user"
import FreeUserUpgrade from "./free-user-upgrade"

interface FreeUserSubscriptionProps {
  user: UserInfo
}

export default function FreeUserSubscription({
  user,
}: FreeUserSubscriptionProps) {
  return (
    <div className="rounded-md border">
      <div className="flex items-center gap-4 rounded-t-md border-b bg-green-50 p-4">
        <div className="rounded-full bg-green-400/30 p-2">
          <StarIcon className="h-6 w-6 stroke-[1.5] text-green-500" />
        </div>
        <h2 className="text-2xl font-medium">Free plan</h2>
      </div>
      <div className="flex flex-col gap-5 p-4 py-5">
        <p className="text-muted-foreground text-sm">
          The Growth Plan is our most popular plan, designed for teams that need
          more agents.
        </p>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 rounded-md border p-4">
            <h4 className="text-sm font-medium">Basic (Hourly)</h4>
            <ul className="flex flex-col gap-2">
              <li className="flex items-center gap-2 text-sm">
                <CheckIcon className="text-muted-foreground h-3 w-3" />
                Deploy one agent
              </li>
              <li className="flex items-center gap-2 text-sm">
                <CheckIcon className="text-muted-foreground h-3 w-3" />
                Capped at 40 hours per week
              </li>
              <li className="flex items-center gap-2 text-sm">
                <CheckIcon className="text-muted-foreground h-3 w-3" />
                Save up to 3 templates
              </li>
              <li className="flex items-center gap-2 text-sm">
                <CheckIcon className="text-muted-foreground h-3 w-3" />
                Any platform of your choice
              </li>
              <li className="flex items-center gap-2 text-sm">
                <CheckIcon className="text-muted-foreground h-3 w-3" />
                Freaky fast support
              </li>
            </ul>
          </div>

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
        </div>
        <FreeUserUpgrade user={user} />
      </div>
    </div>
  )
}
