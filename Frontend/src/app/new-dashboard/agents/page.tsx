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
import ProfileOnboarding from "@/components/new-dashboard/profile/profile-onboarding"
import { fetchAgentsPageData } from "@/new-src/actions/utils/data-fetching"
import { Metadata } from "next"
import { Suspense } from "react"

export const metadata: Metadata = {
  title: "Agents | Squib Dashboard",
  description: "Manage your Squib agents",
}

// Timeout in milliseconds (30 seconds)
const FETCH_TIMEOUT = 30000;

export default async function AgentsPage() {
  // Pass timeout for automatic abort if requests take too long
  const { common, agents, agentStatus } = await fetchAgentsPageData(undefined, FETCH_TIMEOUT)

  return (
    <LayoutContent>
      <LayoutContentMain>
        <PageHeader title="Agents" />
        
        {!common.isVerified && <EmailValidation />}
        
        <Suspense fallback={<SectionLoading />}>
          <AgentsController
            background="transparent"
            filters={true}
            filterPlaceholder="Search agents"
            agents={agents}
            agentStatus={agentStatus}
            rows={3}
          />
        </Suspense>
      </LayoutContentMain>
      
      <LayoutContentSidebar>
        <BuildButton />
        <ProfileOnboarding profileCompletion={common.profileCompletion} />
      </LayoutContentSidebar>
    </LayoutContent>
  )
}
