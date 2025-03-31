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
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { createClient } from "@/lib/utils/supabase/server"
import { getAgents } from "@/new-src/actions/agents"
import { getIsVerified, getProfileCompletion } from "@/new-src/actions/auth"
import {
  getDashboardMetrics,
  getRecentActivities,
} from "@/new-src/actions/overview"

export default async function OverviewPage() {
  const client = await createClient()
  const {
    data: { user },
  } = await client.auth.getUser()

  if (!user) {
    return <div>Error: User not authenticated</div>
  }

  const userId = user.id

  const isVerified = await getIsVerified()
  const profileCompletion = await getProfileCompletion()
  const dashboardMetrics = await getDashboardMetrics(userId)
  const agents = await getAgents(userId)
  const recentActivities = await getRecentActivities(userId)

  if (!recentActivities.success) {
    console.error("Error fetching recent activities:", recentActivities.error)
  }

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Welcome to Squib, Donald" />
        {!isVerified && <EmailValidation />}
        <AgentsOverview dashboardMetrics={dashboardMetrics.metrics} />
        <AgentsController
          title="Your Agents"
          agents={agents.agents}
          agentStatus={agents.agentStatus}
        />
        <AgentsActivity recentActivities={recentActivities.recentActivities} />
      </LayoutContentMain>
      <LayoutContentSidebar>
        <div className="sticky top-2 w-full flex flex-col gap-4">
          <BuildButton />
          <ProfileOnboarding profileCompletion={profileCompletion} />
        </div>
      </LayoutContentSidebar>
    </LayoutContent>
  )
}
