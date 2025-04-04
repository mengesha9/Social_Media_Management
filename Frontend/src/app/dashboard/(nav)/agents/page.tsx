import AgentsController from "@/components/new-dashboard/agents/agents-controller"
import BuildButton from "@/components/new-dashboard/agents/build-button"
import EmailValidation from "@/components/new-dashboard/email/email-validation"
import LayoutContent, {
  LayoutContentMain,
  LayoutContentSidebar,
} from "@/components/new-dashboard/layouts/layout-content"
import PageHeader from "@/components/new-dashboard/page/general/page-header"
import NoAgents from "@/components/new-dashboard/placeholders/no-agents"
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { fetchAgentsPageData } from "@/new-src/new-actions"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Agents | Squib Dashboard",
  description: "Manage your Squib agents",
}

export default async function AgentsPage() {
  const agentsPageData = await fetchAgentsPageData()

  if (!agentsPageData.success || !agentsPageData.data) {
    notFound()
  }

  const { user, agents, agentStatus, completionStatus } = agentsPageData.data

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Agents" />

        {!user.emailVerified && (
          <EmailValidation
            email={user.email}
            name={user.fullName}
            userId={user.id}
          />
        )}

        {agents.length > 0 ? (
          <AgentsController
            user={user as UserInfo}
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
        <ProfileOnboarding profileCompletion={completionStatus} />
      </LayoutContentSidebar>
    </LayoutContent>
  )
}
