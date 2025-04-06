import EmailValidation from "@/components/new-dashboard/email/email-validation"
import LayoutContent, {
  LayoutContentMain,
} from "@/components/new-dashboard/layouts/layout-content"
import SettingsMenu from "@/components/new-dashboard/navigation/settings/settings-navigation"
import PageHeader from "@/components/new-dashboard/page/general/page-header"
import AccountManagement from "@/components/new-dashboard/settings/account/account-management"
import SecurityManagement from "@/components/new-dashboard/settings/security/security-management"
import { SettingsParamPage } from "@/new-src/constants/navigation/types"
import { getUserData } from "@/new-src/utils/supabase/getUserData"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "Settings | Squib Dashboard",
  description: "Manage your Squib settings",
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ page: SettingsParamPage }>
}) {
  const params = await searchParams
  const page = params.page
  const { data: user } = await getUserData({
    withAgentRuntimeSessions: false,
    withOngoingAgentRuntimeSessions: false,
    withSubscriptions: false,
    withAgents: false,
  })

  const isAccountPage = page === "account" || page === undefined
  // const isSubscriptionPage = page === "subscription"
  const isSecurityPage = page === "security"

  if (!user) {
    return <div>Error: User not found</div>
  }

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Settings" />

        {!user.emailVerified && (
          <EmailValidation
            email={user.email}
            name={user.fullName}
            userId={user.id}
          />
        )}

        <SettingsMenu paramPage={page} />
        {isAccountPage && (
          <AccountManagement
            userId={user.id}
            email={user.email ?? ""}
            name={user.fullName ?? ""}
          />
        )}
        {/* {isSubscriptionPage && (
          <SubscriptionManagement
            initialUser={user}
            initialBillingInfo={billingInfo ?? { type: "free", items: [] }}
            initialRunningAgents={runningAgents ?? []}
          />
        )} */}
        {isSecurityPage && <SecurityManagement userId={user.id} />}
      </LayoutContentMain>
    </LayoutContent>
  )
}
