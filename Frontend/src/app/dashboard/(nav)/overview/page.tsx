import BuildButton from "@/components/new-dashboard/agents/build-button"
import EmailValidation from "@/components/new-dashboard/email/email-validation"
import {
  LayoutContentMain,
  LayoutContentSidebar,
} from "@/components/new-dashboard/layouts/layout-content"

import AgentsActivity from "@/components/new-dashboard/agents/agents-activity"
import AgentsController from "@/components/new-dashboard/agents/agents-controller"
import AgentsOverview from "@/components/new-dashboard/agents/agents-overview"
import LayoutContent from "@/components/new-dashboard/layouts/layout-content"
import PageHeader from "@/components/new-dashboard/page/general/page-header"
import NoAgents from "@/components/new-dashboard/placeholders/no-agents"
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { getUserInfo } from "@/lib/database/user/getUserInfo"
import { fetchOverviewPageData } from "@/new-src/actions/server/utils/data-fetching"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Overview | Squib Dashboard",
  description: "Get an overview of all your Squib agents and activities",
}

// Timeout in milliseconds (30 seconds)
const FETCH_TIMEOUT = 30000

export default async function OverviewPage() {
  // Pass timeout for automatic abort if requests take too long
  const { common, metrics, agents, agentStatus, recentActivities } =
    await fetchOverviewPageData(undefined, FETCH_TIMEOUT)

  const user = await getUserInfo()

  if (!user) {
    notFound()
  }

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Welcome to Squib, Donald" />

        {!common.isVerified && (
          <EmailValidation
            email={user.email}
            name={user.fullName}
            user={user}
          />
        )}

        {agents.length > 0 && <AgentsOverview dashboardMetrics={metrics} />}

        {agents.length > 0 ? (
          <AgentsController
            user={user}
            title="Your Agents"
            agents={agents}
            agentStatus={agentStatus}
          />
        ) : (
          <NoAgents message="You haven’t built or deployed any AI agents yet. Get started by creating your first Twitter AI agent and see the platform in action. More agent options are being added soon!" />
        )}

        {recentActivities.length > 0 && (
          <AgentsActivity recentActivities={recentActivities} />
        )}
      </LayoutContentMain>

      <LayoutContentSidebar>
        <BuildButton />
        <ProfileOnboarding profileCompletion={common.profileCompletion} />
      </LayoutContentSidebar>
    </LayoutContent>
  )
}
