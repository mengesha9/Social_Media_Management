import EmailValidation from "@/components/new-dashboard/email/email-validation"
import {
  LayoutContentMain,
  LayoutContentSidebar,
} from "@/components/new-dashboard/layouts/layout-content"

import AgentsController from "@/components/new-dashboard/agents/agents-controller"
import BuildButton from "@/components/new-dashboard/agents/build-button"
import LayoutContent from "@/components/new-dashboard/layouts/layout-content"
import PageHeader from "@/components/new-dashboard/page/general/page-header"
import NoAgents from "@/components/new-dashboard/placeholders/no-agents"
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { getUserInfo } from "@/lib/database/user/getUserInfo"
import { fetchAgentsPageData } from "@/new-src/actions/server/utils/data-fetching"
import { Metadata } from "next"
import { notFound } from "next/navigation"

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

  const user = await getUserInfo()

  if (!user) {
    notFound()
  }

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Agents" />

        {!common.isVerified && (
          <EmailValidation
            email={user.email}
            name={user.fullName}
            user={user}
          />
        )}

        {agents.length > 0 ? (
          <AgentsController
            user={user}
            background="transparent"
            agents={agents}
            agentStatus={agentStatus}
            rows={3}
          />
        ) : (
          <NoAgents message="You haven’t built or deployed any AI agents yet. Get started by creating your first Twitter AI agent and see the platform in action. More agent options are being added soon!" />
        )}
      </LayoutContentMain>

      <LayoutContentSidebar>
        <BuildButton />
        <ProfileOnboarding profileCompletion={common.profileCompletion} />
      </LayoutContentSidebar>
    </LayoutContent>
  )
}
