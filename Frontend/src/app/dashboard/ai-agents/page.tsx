import React, { Suspense } from "react"
import PageLayout from "@/components/layout/page-layout"
import PageHeader from "@/components/interface/header/page-header"
import EmailVerifyAlert from "@/features/agents/components/email-verify-alert"
import { AllAgentsSkeleton } from "@/components/agents/sections/main/all-agents-skeleton"
import getUserAgents from "@/lib/database/user/getUserAgents"
import AgentFeedClient, {
  AgentPageHeader,
} from "@/features/agents/components/agent-feed-client"
import DashboardSidebar from "@/components/ui/sidebar/dashboard-sidebar"
import { AgentStatusProvider } from "@/context/agent-status-provider"

const AiAgentsPage = async () => {
  return (
    <PageLayout gap="md" paddingBottom="sm">
      <div className="flex">
        <div className="flex-grow flex flex-col gap-4">
          <Suspense fallback={<AllAgentsSkeleton />}>
            <AgentFetch />
          </Suspense>
        </div>
        <DashboardSidebar />
      </div>
    </PageLayout>
  )
}

const AgentFetch = async () => {
  const { agents, plan } = await getUserAgents()

  return (
    <>
      <AgentStatusProvider agentIds={agents.map((agent) => agent.id)}>
        <AgentPageHeader plan={plan} />
        <EmailVerifyAlert />
        <AgentFeedClient agents={agents} plan={plan} />
      </AgentStatusProvider>
    </>
  )
}
const AgentHeaderSkeleton = () => {
  return <PageHeader title="AI Agents"></PageHeader>
}

export default AiAgentsPage
