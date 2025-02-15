import AgentBuildForm from "@/components/agents/newBuild/agent-build-form"
import Logo from "@/components/interface/logo/logo"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import AgentNavigation from "@/components/navigation/agent-navigation"
import { AgentBuildProvider } from "@/context/agent-build-provider"

export default function page() {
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
      <AgentBuildProvider mode="build">
        <AgentBuildForm />
      </AgentBuildProvider>
    </PageLayout>
  )
}
