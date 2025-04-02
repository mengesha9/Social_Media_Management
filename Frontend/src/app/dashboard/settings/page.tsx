import PageHeader from "@/components/interface/header/page-header"
import PageLayout from "@/components/layout/page-layout"
import AccountPage from "@/components/settings/pages/account/account-page"
import SecurityPage from "@/components/settings/pages/security/security-page"
import SubscriptionPageServer from "@/components/settings/pages/subscription/subscription-page-server"
import SettingsMenu from "@/components/settings/settings-menu"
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

  return (
    <PageLayout gap="md" paddingBottom="sm">
      <PageHeader title="Settings" />
      <SettingsMenu activePage={params.activePage} />
      {params.activePage === "account" && <AccountPage />}
      {params.activePage === "security" && <SecurityPage />}
      {params.activePage === "subscription" && (
        <SubscriptionPageServer user={user} />
      )}
    </PageLayout>
  )
}

export default SettingsPage
