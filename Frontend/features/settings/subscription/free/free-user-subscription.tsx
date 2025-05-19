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
      <div className="flex flex-col gap-5 p-2 py-3 md:p-4 md:py-5">
        <p className="text-muted-foreground text-sm">
          Choose the plan that’s right for you:
        </p>

        <div className="flex flex-col gap-6">
          {/* Growth Plan */}
          <div className="flex flex-col gap-3 rounded-md border p-3 md:p-4">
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

          {/* Enterprise Plan */}
          <div className="flex flex-col gap-3 rounded-md border p-4">
            <h4 className="text-sm font-medium text-gray-900">
              Enterprise (Custom)
            </h4>
            <ul className="flex flex-col gap-2">
              <li className="flex items-center gap-2 text-sm">
                <CheckIcon className="text-muted-foreground h-3 w-3" />
                Includes all Growth plan features
              </li>
              <li className="flex items-center gap-2 text-sm">
                <CheckIcon className="text-muted-foreground h-3 w-3" />
                Agent swarms
              </li>
              <li className="flex items-center gap-2 text-sm">
                <CheckIcon className="text-muted-foreground h-3 w-3" />
                Competitor intelligence
              </li>
              <li className="flex items-center gap-2 text-sm">
                <CheckIcon className="text-muted-foreground h-3 w-3" />
                Trend analysis
              </li>
              <li className="flex items-center gap-2 text-sm">
                <CheckIcon className="text-muted-foreground h-3 w-3" />
                SSO login
              </li>
              <li className="flex items-center gap-2 text-sm">
                <CheckIcon className="text-muted-foreground h-3 w-3" />
                Dedicated account manager
              </li>
            </ul>
          </div>
        </div>
        <FreeUserUpgrade user={user} />
      </div>
    </div>
  )
}
