import React, { Suspense } from "react"
import PageLayout from "@/components/layout/page-layout"
import PageHeader from "@/components/interface/header/page-header"
import CreateAgent from "@/components/agents/create-agent"
import EmailVerifyAlert from "@/features/agents/components/email-verify-alert"
import { AllAgentsSkeleton } from "@/components/agents/sections/main/all-agents-skeleton"
import getUserAgents from "@/lib/database/user/getUserAgents"
import AgentFeedClient from "@/features/agents/components/agent-feed-client"

const AiAgentsPage = () => {
  return (
    <PageLayout gap="md" paddingBottom="sm">
      <PageHeader title="AI Agents">
        <CreateAgent />
      </PageHeader>
      <EmailVerifyAlert />
      <Suspense fallback={<AllAgentsSkeleton />}>
        <AgentFetch />
      </Suspense>
    </PageLayout>
  )
}

const AgentFetch = async () => {
  const agents = await getUserAgents()

  return (
    <>
      <AgentFeedClient agents={agents} />
    </>
  )
}

export default AiAgentsPage
