import Logo from "@/components/interface/logo/logo"
import {
  UpgradeToMonthlyButton,
  UpgradeToHourlyButton,
} from "./subscription-interactive"
import { UserInfo } from "@/lib/database/user/getUserInfo"
export const FreeSubscriptionView = ({ user }: { user: UserInfo }) => {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Logo type="general" size="sm" />
        <div className="flex flex-col">
          <p className="text-xl font-medium">Squib Free</p>
          <p className="text-sm text-gray-500">
            You are currently on the free plan
          </p>
        </div>
      </div>
      <div className="p-4 rounded-md border border-gray-200 mt-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 rounded-md bg-gray-50">
            <p className="text-sm font-medium">Upgrade to Hourly</p>
            <p className="text-sm text-gray-500">
              A good way to try out Agents by Squib
            </p>
            <p>$50/month + $17/hour (charged minutely)</p>
            <ul>
              <li>Feature 1</li>
              <li>Feature 2</li>
              <li>Feature 3</li>
              <li>Feature 4</li>
              <li>Feature 5</li>
            </ul>
            <UpgradeToHourlyButton
              email={user.email}
              currentCustomerId={user.stripeCustomerId}
            />
          </div>
          <div className="p-4 rounded-md bg-gray-50">
            <p className="text-sm font-medium">Upgrade to Monthly</p>
            <p className="text-sm text-gray-500">
              Get all the cool features of Squib
            </p>
            <p>$2000/month</p>
            <ul>
              <li>Feature 1</li>
              <li>Feature 2</li>
              <li>Feature 3</li>
              <li>Feature 4</li>
              <li>Feature 5</li>
            </ul>
            <UpgradeToMonthlyButton
              email={user.email}
              userId={user.id}
              currentCustomerId={user.stripeCustomerId}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
