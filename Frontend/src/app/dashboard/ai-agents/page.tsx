import React, { Suspense } from "react"
import PageLayout from "@/components/layout/page-layout"
import PageHeader from "@/components/interface/header/page-header"
import CreateAgent from "@/components/agents/create-agent"
import EmailVerifyAlert from "@/features/agents/components/email-verify-alert"
import { AllAgentsSkeleton } from "@/components/agents/sections/main/all-agents-skeleton"
import getUserAgents from "@/lib/database/user/getUserAgents"
import AgentFeedClient from "@/features/agents/components/agent-feed-client"
import { createClient } from "@/lib/utils/supabase/server"
import { db } from "@/db"
import { eq } from "drizzle-orm"
import { usersTable } from "@/db/schema/user/user-schema"
import { Button } from "@/components/ui/button"

const AiAgentsPage = () => {
  return (
    <PageLayout gap="md" paddingBottom="sm">
      <Suspense fallback={<AgentHeaderSkeleton />}>
        <AgentHeader />
      </Suspense>
      <EmailVerifyAlert />
      <Suspense fallback={<AllAgentsSkeleton />}>
        <AgentFetch />
      </Suspense>
    </PageLayout>
  )
}

const AgentHeader = async () => {
  const client = await createClient()
  const user = await client.auth.getUser()
  if (!user.data.user) {
    return null
  }
  const userData = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, user.data.user?.id),
  })
  if (!userData) {
    return (
      <PageHeader title="AI Agents">
        <CreateAgent />
      </PageHeader>
    )
  }
  return (
    <PageHeader
      title={`AI Agents (${userData.plan} plan) (0/${userData.agentLimit} running)`}
    >
      <div className="flex gap-2">
        <Button variant="outline">Upgrade</Button>
        <CreateAgent />
      </div>
    </PageHeader>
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
const AgentHeaderSkeleton = () => {
  return (
    <PageHeader title="AI Agents">
      <CreateAgent />
    </PageHeader>
  )
}

export default AiAgentsPage
