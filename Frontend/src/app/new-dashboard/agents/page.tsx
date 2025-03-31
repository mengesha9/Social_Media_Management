import EmailValidation from "@/components/new-dashboard/email/email-validation"
import {
  LayoutContentMain,
  LayoutContentSidebar,
} from "@/components/new-dashboard/layouts/layout-content"

import AgentsController from "@/components/new-dashboard/agents/agents-controller"
import BuildButton from "@/components/new-dashboard/agents/build-button"
import LayoutContent from "@/components/new-dashboard/layouts/layout-content"
import PageHeader from "@/components/new-dashboard/page/general/page-header"
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { createClient } from "@/lib/utils/supabase/server"
import { getAgents } from "@/new-src/actions/agents"
import { getIsVerified, getProfileCompletion } from "@/new-src/actions/auth"

export default async function AgentsPage() {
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
  const agents = await getAgents(userId)

  if (!agents.success) {
    return <div>Error: {agents.error}</div>
  }

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Agents" />
        {!isVerified && <EmailValidation />}
        <AgentsController
          background="transparent"
          filters={true}
          filterPlaceholder="Search agents"
          agents={agents.agents}
          agentStatus={agents.agentStatus}
          rows={3}
        />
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
