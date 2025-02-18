import React from "react"

import CreateAgent from "@/components/agents/create-agent"
import PageHeader from "@/components/interface/header/page-header"
import PageLayout from "@/components/layout/page-layout"
import GridLayout from "@/components/layout/grid/grid-layout"
import AsideDisplay from "@/components/templates/sections/main/aside-display"
import TemplateFeed from "@/features/templates/components/template-feed"
import AgentsOverview from "@/features/agents/components/agents-overview"
import RecentActivities from "@/features/agents/components/recent-activities"
import TemplateFetch from "@/features/templates/newComponents/template-fetch"
import getUserAgents from "@/lib/database/user/getUserAgents"
import EmailVerifyAlert from "@/features/agents/components/email-verify-alert"
import { AgentStatusProvider } from "@/context/agent-status-provider"
import { createClient } from "@/lib/utils/supabase/server"
import getOverviewAgentsData from "@/lib/database/user/getOverviewAgentsData"

const templateConfig = {
  hot: {
    display: false,
  },
  categories: {
    display: false,
  },
  all: {
    display: true,
    title: "Ready-to-go Agents",
    subtitle: "Deploy one of our flagship agents",
    filter: true,
    count: 4,
  },
}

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
      <HeaderFetch />
      <EmailVerifyAlert />
      <AgentFetch />
      <GridLayout columns={4} fullScreen>
        <RecentActivities />
      </GridLayout>
      <GridLayout columns={4} fullScreen>
        <TemplateFetch displayEnvironment="overview" />
        <AsideDisplay navigation={false} paddingTop="none" fullHeight={true} />
      </GridLayout>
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
      title={`Welcome, ${user.data.user.user_metadata.full_name.split(" ")[0].charAt(0).toUpperCase() + user.data.user.user_metadata.full_name.split(" ")[0].slice(1)}`}
    >
      <CreateAgent />
    </PageHeader>
  )
}

const AgentFetch = async () => {
  const agents = await getOverviewAgentsData()
  if (!agents) {
    return null
  }

  return (
    <>
      <AgentStatusProvider agentIds={agents.agents.map((agent) => agent.id)}>
        <AgentsOverview agents={agents.agents} totalCount={agents.totalCount} />
      </AgentStatusProvider>
    </>
  )
}

export default OverviewPage
