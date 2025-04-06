import AgentStoreInitializer from "@/components/new-dashboard/agents/agent-store-initializer"
import AgentsActivity from "@/components/new-dashboard/agents/agents-activity"
import AgentsController from "@/components/new-dashboard/agents/agents-controller"
import AgentsOverview from "@/components/new-dashboard/agents/agents-overview"
import BuildButton from "@/components/new-dashboard/agents/build-button"
import EmailValidation from "@/components/new-dashboard/email/email-validation"
import LayoutContent, {
  LayoutContentMain,
  LayoutContentSidebar,
} from "@/components/new-dashboard/layouts/layout-content"
import PageHeader from "@/components/new-dashboard/page/general/page-header"
import NoAgents from "@/components/new-dashboard/placeholders/no-agents"
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { fetchOverviewPageData } from "@/new-src/actions"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Overview | Squib Dashboard",
  description: "Get an overview of all your Squib agents and activities",
}

export default async function OverviewPage() {
  const overviewPageData = await fetchOverviewPageData()

  if (!overviewPageData.success || !overviewPageData.data) {
    notFound()
  }

  const {
    user,
    agents,
    agentStatus,
    metrics,
    recentActivities,
    completionStatus,
  } = overviewPageData.data

  console.log("Metrics", metrics)

  return (
    <LayoutContent>
      <LayoutContentMain>
        <AgentStoreInitializer
          initialAgents={agents}
          initialAgentStatus={agentStatus}
        />
        <PageHeader title={`Welcome to Squib, ${user.fullName}`} />

        {!user.emailVerified && (
          <EmailValidation
            email={user.email}
            name={user.fullName}
            userId={user.id}
          />
        )}

        {agents.length > 0 ? (
          <>
            <AgentsOverview dashboardMetrics={metrics} />
            <AgentsController
              user={user}
              title="Your Agents"
              initialAgents={agents}
              initialAgentStatus={agentStatus}
            />
          </>
        ) : (
          <NoAgents message="You haven’t built or deployed any AI agents yet. Get started by creating your first Twitter AI agent and see the platform in action. More agent options are being added soon!" />
        )}

        {recentActivities.length > 0 && (
          <AgentsActivity recentActivities={recentActivities} />
        )}
      </LayoutContentMain>

      <LayoutContentSidebar>
        <BuildButton />
        <ProfileOnboarding profileCompletion={completionStatus} />
      </LayoutContentSidebar>
    </LayoutContent>
  )
}
