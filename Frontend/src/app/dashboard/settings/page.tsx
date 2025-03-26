import PageHeader from "@/components/interface/header/page-header"
import PageLayout from "@/components/layout/page-layout"
import AccountPage from "@/components/settings/pages/account/account-page"
import SecurityPage from "@/components/settings/pages/security/security-page"
import SubscriptionPage from "@/components/settings/pages/subscription/subscription-page"
import SettingsMenu from "@/components/settings/settings-menu"

const SettingsPage = async ({
  searchParams,
}: {
  searchParams: Promise<{
    activePage: string
    success?: "true" | "false"
    addition?: "hourly" | "free" | "monthly" | "agent" | "removeAgent"
  }>
}) => {
  const params = await searchParams

  return (
    <PageLayout gap="md" paddingBottom="sm">
      <PageHeader title="Settings" />
      <SettingsMenu activePage={params.activePage} />
      {params.activePage === "account" && <AccountPage />}
      {params.activePage === "security" && <SecurityPage />}
      {params.activePage === "subscription" && <SubscriptionPage />}
    </PageLayout>
  )
}

export default SettingsPage
