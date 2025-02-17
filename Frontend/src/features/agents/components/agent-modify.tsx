import React from "react"

import Logo from "@/components/interface/logo/logo"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import AgentNavigation from "@/components/navigation/agent-navigation"
import AgentBuilder from "./agent-builder"
import { AgentBuildProvider } from "@/context/agent-build-provider"

interface Params {
  params: Promise<{ agent_id: string }>
  mode: "build" | "edit"
}

const AgentModify = ({ params, mode = "edit" }: Params) => {
  return (
    <PageLayout>
      <SectionLayout
        flexDirection="row"
        className="justify-between items-center"
        horizontalPadding="none"
      >
        <Logo href="/dashboard/ai-agents" />
        <AgentNavigation />
      </SectionLayout>
      <SectionLayout
        flexDirection="column"
        horizontalPadding="none"
        className="w-full mt-12"
      >
        <AgentBuildProvider mode={mode}>
          <AgentBuilder mode={mode} params={params} />
        </AgentBuildProvider>
      </SectionLayout>
    </PageLayout>
  )
}

export default AgentModify
