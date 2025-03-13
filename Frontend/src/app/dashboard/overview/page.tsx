import React from "react"
import CreateAgent from "@/components/agents/create-agent"
import PageHeader from "@/components/interface/header/page-header"
import PageLayout from "@/components/layout/page-layout"
import AgentsOverview from "@/features/agents/components/agents-overview"
import RecentActivities from "@/features/agents/components/recent-activities"
// import TemplateFetch from "@/features/templates/components/template-fetch"
import EmailVerifyAlert from "@/features/agents/components/email-verify-alert"
import { AgentStatusProvider } from "@/context/agent-status-provider"
import { createClient } from "@/lib/utils/supabase/server"
import getOverviewAgentsData from "@/lib/database/user/getOverviewAgentsData"
import { AsideDisplayViewControl } from "@/components/templates/sections/main/aside-display-view-control"
// import VideoTutorial from "@/features/branding/components/video-tutorial"
import ProfileCompletion from "@/features/profile/components/profile-completion"

export type OverviewData = {
  deploymentData: {
    totalAgents: number
    percentageChange: number
  }
  interactionData: {
    totalInteractions: number
    percentageChange: number
  }
  reliabilityData: {
    uptime: number
    percentageChange: number
  }
}

const OverviewPage = () => {
  return (
    <PageLayout gap="md" paddingBottom="md">
      <div className="flex">
        <div className="flex-grow flex flex-col gap-4">
          <HeaderFetch />
          <EmailVerifyAlert />
          <AgentFetch />
          <RecentActivitiesFetch />
          {/* <TemplateFetch displayEnvironment="overview" /> */}
        </div>
        <AsideDisplayViewControl>
          <CreateAgent />
          <ProfileCompletion />
          {/* <VideoTutorial
            header="Learn about templates"
            subtitle="Get started with how to clone and modify agents on Squib"
            footer={true}
            footerContent={{
              message: "Docs",
              link: "/docs/",
            }}
          /> */}
        </AsideDisplayViewControl>
      </div>
    </PageLayout>
  )
}

const HeaderFetch = async () => {
  const client = await createClient()
  const user = await client.auth.getUser()
  if (!user.data.user) {
    return null
  }
  return (
    <PageHeader
      title={`Welcome to Squib, ${user.data.user.user_metadata.full_name.split(" ")[0].charAt(0).toUpperCase() + user.data.user.user_metadata.full_name.split(" ")[0].slice(1)}`}
    ></PageHeader>
  )
}

const AgentFetch = async () => {
  const agentsData = await getOverviewAgentsData()
  if (!agentsData) {
    return null
  }

  const {
    agents,
    totalCount,
    totalInteractions,
    interactionPercentageChange,
    agentPercentageChange,
    reliabilityPercentageChange,
    currentReliability,
  } = agentsData

  return (
    <>
      <AgentStatusProvider agentIds={agents.map((agent) => agent.id)}>
        <AgentsOverview
          agents={agents}
          totalCount={totalCount}
          totalInteractions={totalInteractions}
          interactionPercentageChange={interactionPercentageChange}
          agentPercentageChange={agentPercentageChange}
          reliabilityPercentageChange={reliabilityPercentageChange}
          currentReliability={currentReliability}
        />
      </AgentStatusProvider>
    </>
  )
}

const RecentActivitiesFetch = async () => {
  const agentsData = await getOverviewAgentsData()
  if (!agentsData || !agentsData.recentActivities) {
    return <RecentActivities />
  }

  return <RecentActivities initialActivities={agentsData.recentActivities} />
}

export default OverviewPage
