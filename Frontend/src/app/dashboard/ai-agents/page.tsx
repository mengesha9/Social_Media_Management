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
import VideoTutorial from "@/features/branding/components/video-tutorial"
import ProfileCompletion from "@/features/profile/components/profile-completion"
import { AsideDisplayViewControl } from "@/components/templates/sections/main/aside-display-view-control"

const AiAgentsPage = () => {
  return (
    <PageLayout gap="md" paddingBottom="sm">
      <div className="flex">
        <div className="flex-grow flex flex-col gap-4">
          <Suspense fallback={<AgentHeaderSkeleton />}>
            <AgentHeader />
          </Suspense>
          <EmailVerifyAlert />
          <Suspense fallback={<AllAgentsSkeleton />}>
            <AgentFetch />
          </Suspense>
        </div>
        <AsideDisplayViewControl>
          <CreateAgent />
          <ProfileCompletion />
          <VideoTutorial
            header="Learn about templates"
            subtitle="Get started with how to clone and modify agents on Squib"
            footer={true}
            footerContent={{
              message: "Docs",
              link: "/dashboard/templates",
            }}
          />
        </AsideDisplayViewControl>
      </div>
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
