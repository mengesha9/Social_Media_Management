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
import { SectionLoading } from "@/components/new-dashboard/layouts/loading"
import PageHeader from "@/components/new-dashboard/page/general/page-header"
import NoAgents from "@/components/new-dashboard/placeholders/no-agents"
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { fetchOverviewPageData } from "@/new-src/actions/server/utils/data-fetching"
import { Metadata } from "next"
import { Suspense } from "react"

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

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Welcome to Squib, Donald" />

        {!common.isVerified && <EmailValidation />}

        <Suspense fallback={<SectionLoading />}>
          {agents.length > 0 && <AgentsOverview dashboardMetrics={metrics} />}
        </Suspense>

        <Suspense fallback={<SectionLoading />}>
          {agents.length > 0 ? (
            <AgentsController
              title="Your Agents"
              agents={agents}
              agentStatus={agentStatus}
            />
          ) : (
            <NoAgents message="You haven’t built or deployed any AI agents yet. Get started by creating your first Twitter AI agent and see the platform in action. More agent options are being added soon!" />
          )}
        </Suspense>

        <Suspense fallback={<SectionLoading />}>
          {recentActivities.length > 0 && (
            <AgentsActivity recentActivities={recentActivities} />
          )}
        </Suspense>
      </LayoutContentMain>

      <LayoutContentSidebar>
        <BuildButton />
        <ProfileOnboarding profileCompletion={common.profileCompletion} />
      </LayoutContentSidebar>
    </LayoutContent>
  )
}
