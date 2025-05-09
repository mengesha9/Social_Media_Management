import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { redirect } from "next/navigation"
import AccountSettings from "./account/account-settings"
import SecuritySettings from "./security/security-settings"
import SubscriptionSettings from "./subscription/subscription-settings"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"

export default function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab: string }>
}) {
  return (
    <Suspense fallback={<SettingsPageSkeleton />}>
      <SettingsPageInner searchParams={searchParams} />
    </Suspense>
  )
}

async function SettingsPageInner({
  searchParams,
}: {
  searchParams: Promise<{ tab: string }>
}) {
  const { tab } = await searchParams
  if (!tab) {
    redirect("/dashboard/settings?tab=account")
  }
  if (tab !== "account" && tab !== "subscription" && tab !== "security") {
    notFound()
  }

  const { data, error } = await getUserInfo()

  if (error || !data) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={tab}>
        <TabsList className="2xs:grid-cols-3 2xs:w-fit grid w-full grid-cols-1">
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

export function SettingsPageSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-10 w-92.5" />
      {/* {tab === "account" && <AccountSettings user={data} />}
        {tab === "subscription" && <SubscriptionSettings user={data} />}
        {tab === "security" && <SecuritySettings />} */}
      <div className="mt-4 flex flex-col gap-1">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-5 w-46" />
      </div>
    </div>
  )
}
