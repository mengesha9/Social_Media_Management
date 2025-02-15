import React, { Suspense } from "react"
import PageLayout from "@/components/layout/page-layout"
import PageHeader from "@/components/interface/header/page-header"
import CreateAgent from "@/components/agents/create-agent"

import AgentFeed from "@/features/agents/components/agent-feed"
import EmailVerifyAlert from "@/features/agents/components/email-verify-alert"
import { AllAgentsSkeleton } from "@/components/agents/sections/main/all-agents-skeleton"

const AiAgentsPage = () => {
  return (
    <PageLayout gap="md" paddingBottom="sm">
      <PageHeader title="AI Agents">
        <CreateAgent />
      </PageHeader>
      <EmailVerifyAlert />
      <Suspense fallback={<AllAgentsSkeleton />}>
        <AgentFeed />
      </Suspense>
    </PageLayout>
  )
}

export default AiAgentsPage
