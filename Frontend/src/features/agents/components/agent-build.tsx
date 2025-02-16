import React from "react"

import Logo from "@/components/interface/logo/logo"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import AgentNavigation from "@/components/navigation/agent-navigation"
import AgentSetup from "@/features/agents/components/agent-setup"

const AgentBuild = ({ mode = "build" }: { mode: "build" | "edit" }) => {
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
      <AgentSetup mode={mode} />
    </PageLayout>
  )
}

export default AgentBuild
