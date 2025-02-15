import React from "react"

import CreateAgent from "@/components/agents/create-agent"
import PageHeader from "@/components/interface/header/page-header"
import PageLayout from "@/components/layout/page-layout"
import GridLayout from "@/components/layout/grid/grid-layout"
import AsideDisplay from "@/components/templates/sections/main/aside-display"
import TemplateFeed from "@/features/templates/components/template-feed"
import AgentsOverview from "@/features/agents/components/agents-overview"
import RecentActivities from "@/features/agents/components/recent-activities"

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

const content: OverviewData = {
  deploymentData: {
    totalAgents: 12,
    percentageChange: 40,
  },
  interactionData: {
    totalInteractions: 14000,
    percentageChange: 12,
  },
  reliabilityData: {
    uptime: 95,
    percentageChange: -2,
  },
}

const OverviewPage = () => {
  return (
    <PageLayout gap="md">
      <PageHeader title="Welcome, Donald">
        <CreateAgent />
      </PageHeader>
      <AgentsOverview data={content} />
      {/* <p>Make sure to refactor AgentsOverview component</p> */}
      <GridLayout columns={4} fullScreen>
        <TemplateFeed
          config={templateConfig}
          paddingTop="none"
          paddingBottom="none"
        />
        <AsideDisplay navigation={false} paddingTop="none" fullHeight={true} />
      </GridLayout>
      <GridLayout columns={4} fullScreen>
        <RecentActivities />
      </GridLayout>
    </PageLayout>
  )
}

export default OverviewPage
