import React, { Suspense } from "react"
import PageLayout from "@/components/layout/page-layout"
import PageHeader from "@/components/interface/header/page-header"
import CreateAgent from "@/components/agents/create-agent"
import EmailVerifyAlert from "@/features/agents/components/email-verify-alert"
import { AllAgentsSkeleton } from "@/components/agents/sections/main/all-agents-skeleton"
import getUserAgents from "@/lib/database/user/getUserAgents"
import AgentFeedClient from "@/features/agents/components/agent-feed-client"
import VideoTutorial from "@/features/branding/components/video-tutorial"
import ProfileCompletion from "@/features/profile/components/profile-completion"
import { AsideDisplayViewControl } from "@/components/templates/sections/main/aside-display-view-control"

const AiAgentsPage = () => {
  return (
    <PageLayout gap="md" paddingBottom="sm">
      <div className="flex">
        <div className="flex-grow flex flex-col gap-4">
          <PageHeader title="AI Agents"></PageHeader>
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

const AgentFetch = async () => {
  const agents = await getUserAgents()

  return (
    <>
      <AgentFeedClient agents={agents} />
    </>
  )
}

export default AiAgentsPage
