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
import { getIsVerified, getProfileCompletion } from "@/new-src/actions/auth"
import { getDashboardMetrics } from "@/new-src/actions/overview"

export default async function OverviewPage() {
  const isVerified = await getIsVerified()
  const profileCompletion = await getProfileCompletion()
  const dashboardMetrics = await getDashboardMetrics()

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Welcome to Squib, Donald" />
        {!isVerified && <EmailValidation />}
        <AgentsOverview dashboardMetrics={dashboardMetrics} />
        {/* <AgentsController agents={dashboardMetrics.agents} /> */}
        <AgentsController title="Your Agents" />
        <AgentsActivity />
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
