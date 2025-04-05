import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { redirect } from "next/navigation"
import AccountSettings from "./account/account-settings"
import SecuritySettings from "./security/security-settings"
import SubscriptionSettings from "./subscription/subscription-settings"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
export default async function SettingsPage({ tab }: { tab: string }) {
  if (!tab) {
    redirect("/dashboard/settings?tab=account")
  }

  const { data, error } = await getUserInfo()

  if (error || !data) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-4">
      <Tabs defaultValue={tab}>
        <TabsList className="grid w-fit grid-cols-3">
          <TabsTrigger value="account" asChild>
            <Link
              className="!text-base"
              href="/dashboard/settings?tab=account"
              prefetch={tab !== "account"}
            >
              Account
            </Link>
          </TabsTrigger>
          <TabsTrigger value="subscription" asChild>
            <Link
              className="!text-base"
              href="/dashboard/settings?tab=subscription"
              prefetch={tab !== "subscription"}
            >
              Subscription
            </Link>
          </TabsTrigger>
          <TabsTrigger value="security" asChild>
            <Link
              className="!text-base"
              href="/dashboard/settings?tab=security"
              prefetch={tab !== "security"}
            >
              Security
            </Link>
          </TabsTrigger>
        </TabsList>
        {tab === "account" && <AccountSettings user={data} />}
        {tab === "subscription" && <SubscriptionSettings user={data} />}
        {tab === "security" && <SecuritySettings />}
      </Tabs>
    </div>
  )
}
