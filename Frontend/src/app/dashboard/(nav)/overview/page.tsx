import AgentsActivity from "@/components/new-dashboard/agents/agents-activity"
import AgentsController from "@/components/new-dashboard/agents/agents-controller"
import AgentsOverview from "@/components/new-dashboard/agents/agents-overview"
import BuildButton from "@/components/new-dashboard/agents/build-button"
import EmailValidation from "@/components/new-dashboard/email/email-validation"
import {
  LayoutContentMain,
  LayoutContentSidebar,
} from "@/components/new-dashboard/layouts/layout-content"

import LayoutContent from "@/components/new-dashboard/layouts/layout-content"
import PageHeader from "@/components/new-dashboard/page/general/page-header"
import NoAgents from "@/components/new-dashboard/placeholders/no-agents"
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { getUserInfo } from "@/lib/database/user/getUserInfo"
import { getAgents } from "@/new-src/new-actions/agent"
import { checkProfileCompletion } from "@/new-src/new-actions/auth"
import {
  getDashboardMetrics,
  getRecentActivities,
} from "@/new-src/new-actions/overview"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Overview | Squib Dashboard",
  description: "Get an overview of all your Squib agents and activities",
}

export default async function OverviewPage() {
  const user = await getUserInfo()

  if (!user) {
    notFound()
  }

  const agentsResponse = await getAgents(user.id)

  if (!agentsResponse.success) {
    notFound()
  }

  const { agents, agentStatus } = agentsResponse.data

  const metricsResponse = await getDashboardMetrics(user.id, agents)

  if (!metricsResponse.success) {
    notFound()
  }

  const { metrics } = metricsResponse.data

  const recentActivitiesResponse = await getRecentActivities(user.id)

  if (!recentActivitiesResponse.success) {
    notFound()
  }

  const { recentActivities } = recentActivitiesResponse.data

  const profileResponse = await checkProfileCompletion(user.id)

  if (!profileResponse.success) {
    notFound()
  }

  const { completionStatus } = profileResponse.data

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title={`Welcome to Squib, ${user.fullName}`} />

        {!user.emailVerified && (
          <EmailValidation
            email={user.email}
            name={user.fullName}
            userId={user.id}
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
        <ProfileOnboarding profileCompletion={completionStatus} />
      </LayoutContentSidebar>
    </LayoutContent>
  )
}
