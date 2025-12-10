import PageHeader from "@/components/interface/page-header"
import { OAuthMigrationProvider } from "@/components/oauth-migration-provider"
import EmailAlert from "@/features/accounts/email-verify-alert/email-alert"
import AgencyOnboardingSteps from "@/features/overview/agency/agency-onboarding-steps"
import AgencyOverview from "@/features/overview/agency/agency-overview"
import OverviewAgentList from "@/features/overview/overview-agent-list"
import OverviewDataView from "@/features/overview/overview-data-view"
import PostCheckoutHandler from "@/features/overview/post-checkout-handler"
import SlackConnectCard from "@/features/slack-connect/slack-connect-card"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { AgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { db, slackConnectInvitationsTable } from "@squib/db"
import { eq } from "drizzle-orm"

export const dynamic = "force-dynamic"

// Main overview content component
async function OverviewContent() {
  const { data, error } = await getUserInfo({
    withAgents: true,
    withCredentials: true,
    withOrganization: true,
  })

  const slackInvitation = data
    ? await db.query.slackConnectInvitationsTable.findFirst({
        where: eq(slackConnectInvitationsTable.userId, data.id),
      })
    : null

  const shouldShowSlackCard =
    !slackInvitation || slackInvitation.dismissalPreference !== "never_again"

  if (error || !data) {
    return (
      <div className="flex flex-col">
        <PageHeader>Welcome</PageHeader>
        <p className="text-muted-foreground -mt-3 mb-4 text-sm">
          Monitor your agents and track their performance
        </p>
        <div className="flex gap-3">
          <div className="flex flex-grow flex-col gap-3">
            <div className="bg-card rounded-lg border p-4">
              <p className="text-muted-foreground">
                Unable to load data. Please reload the page or contact support if the problem
                persists.
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <OAuthMigrationProvider
      agents={data.agents as AgentInfo<{ withCredentials: true }>[] | undefined}
    >
      <PostCheckoutHandler />
      <div className="flex flex-col">
        <PageHeader>Welcome, {data.fullName.split(" ")[0]}</PageHeader>
        <p className="text-muted-foreground -mt-3 mb-4 text-sm">
          Monitor your agents and track their performance
        </p>

        <div className="flex gap-3">
          <div className="flex flex-grow flex-col gap-3">
            {!data.emailVerified && <EmailAlert user={data} />}

            {data.plan === "pro" && shouldShowSlackCard && <SlackConnectCard userId={data.id} />}

            {data.organization ? (
              <>
                <AgencyOnboardingSteps user={data} />
                <AgencyOverview user={data} />
              </>
            ) : (
              <>
                <OverviewDataView
                  user={
                    data as unknown as UserInfo<{
                      withAgents: true
                      withCredentials: true
                      withOrganization: true
                    }>
                  }
                />
                <OverviewAgentList
                  user={data as unknown as UserInfo<{ withAgents: true; withCredentials: true }>}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </OAuthMigrationProvider>
  )
}

export default function page() {
  return <OverviewContent />
}
