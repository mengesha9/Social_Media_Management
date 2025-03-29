import PageHeader from "@/components/interface/header/page-header"
import PageLayout from "@/components/layout/page-layout"
import AccountPage from "@/components/settings/pages/account/account-page"
import SecurityPage from "@/components/settings/pages/security/security-page"
import SubscriptionPage from "@/components/settings/pages/subscription/subscription-page"
import SettingsMenu from "@/components/settings/settings-menu"
import { subscriptionFn } from "@/lib/database/subscription"
import { getUserInfo } from "@/lib/database/user/getUserInfo"
import { redirect } from "next/navigation"
const SettingsPage = async ({
  searchParams,
}: {
  searchParams: Promise<{
    activePage: string
  }>
}) => {
  const params = await searchParams
  const user = await getUserInfo()
  if (!user) {
    redirect("/accounts/login")
  }

  const subscription = await subscriptionFn.getUserSubscription(user?.id ?? "")

  return (
    <PageLayout gap="md" paddingBottom="sm">
      <PageHeader title="Settings" />
      <SettingsMenu activePage={params.activePage} />
      {params.activePage === "account" && <AccountPage />}
      {params.activePage === "security" && <SecurityPage />}
      {params.activePage === "subscription" && (
        <SubscriptionPage userId={user.id} subscription={subscription} />
      )}
    </PageLayout>
  )
}

export default SettingsPage
