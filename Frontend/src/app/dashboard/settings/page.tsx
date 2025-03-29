import PageHeader from "@/components/interface/header/page-header"
import PageLayout from "@/components/layout/page-layout"
import AccountPage from "@/components/settings/pages/account/account-page"
import SecurityPage from "@/components/settings/pages/security/security-page"
import SubscriptionPage from "@/components/settings/pages/subscription/subscription-page"
import SettingsMenu from "@/components/settings/settings-menu"
import { subscriptionFn } from "@/lib/database/subscription"
import { createClient } from "@/lib/utils/supabase/server"

const SettingsPage = async ({
  searchParams,
}: {
  searchParams: Promise<{
    activePage: string
  }>
}) => {
  const params = await searchParams

  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError) {
    console.error(authError)
    return <div></div>
  }

  const subscription = await subscriptionFn.getUserSubscription(user?.id ?? "")

  return (
    <PageLayout gap="md" paddingBottom="sm">
      <PageHeader title="Settings" />
      <SettingsMenu activePage={params.activePage} />
      {params.activePage === "account" && <AccountPage />}
      {params.activePage === "security" && <SecurityPage />}
      {params.activePage === "subscription" && (
        <SubscriptionPage userId={user?.id ?? ""} subscription={subscription} />
      )}
    </PageLayout>
  )
}

export default SettingsPage
