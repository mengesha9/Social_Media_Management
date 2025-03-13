import React from "react"

import SettingsMenu from "@/components/settings/settings-menu"
import PageHeader from "@/components/interface/header/page-header"
import PageLayout from "@/components/layout/page-layout"
import AccountPage from "@/components/settings/pages/account-page"
import SubscriptionPage from "@/components/settings/subscriptions/subscription-page"
import SecurityPage from "@/components/settings/pages/security-page"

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
      {params.activePage === "subscription" && (
        <SubscriptionPage success={params.success} addition={params.addition} />
      )}
      {params.activePage === "security" && <SecurityPage />}
    </PageLayout>
  )
}

export default SettingsPage
