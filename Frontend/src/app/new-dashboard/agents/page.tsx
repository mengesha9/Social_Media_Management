import EmailValidation from "@/components/new-dashboard/email/email-validation"
import {
  LayoutContentMain,
  LayoutContentSidebar,
} from "@/components/new-dashboard/layouts/layout-content"

import AgentsController from "@/components/new-dashboard/agents/agents-controller"
import BuildButton from "@/components/new-dashboard/agents/build-button"
import LayoutContent from "@/components/new-dashboard/layouts/layout-content"
import { SectionLoading } from "@/components/new-dashboard/layouts/loading"
import PageHeader from "@/components/new-dashboard/page/general/page-header"
import NoAgents from "@/components/new-dashboard/placeholders/no-agents"
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { fetchAgentsPageData } from "@/new-src/actions/server/utils/data-fetching"
import { Metadata } from "next"
import { Suspense } from "react"

export const metadata: Metadata = {
  title: "Agents | Squib Dashboard",
  description: "Manage your Squib agents",
}

// Timeout in milliseconds (30 seconds)
const FETCH_TIMEOUT = 30000

export default async function AgentsPage() {
  // Pass timeout for automatic abort if requests take too long
  const { common, agents, agentStatus } = await fetchAgentsPageData(
    undefined,
    FETCH_TIMEOUT
  )

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Agents" />

        {!common.isVerified && <EmailValidation />}

        <Suspense fallback={<SectionLoading />}>
          {agents.length > 0 ? (
            <AgentsController
              background="transparent"
              agents={agents}
              agentStatus={agentStatus}
              rows={3}
            />
          ) : (
            <NoAgents message="You haven’t built or deployed any AI agents yet. Get started by creating your first Twitter AI agent and see the platform in action. More agent options are being added soon!" />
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
