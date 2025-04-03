"use client"

import { Suspense } from "react"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import Logo from "@/components/interface/logo/logo"
import AgentNavigation from "@/components/navigation/agent-navigation"

// Added a loading component to show while the actual content loads
const BuildPageLoading = () => {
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
        className="w-full mt-12 max-w-screen-lg mx-auto"
      >
        <div className="flex justify-center items-center p-12">
          <div className="h-12 w-12 rounded-full animate-spin border-4 border-gray-200 border-t-blue-600"></div>
        </div>
      </SectionLayout>
    </PageLayout>
  )
}

// Use dynamic import to defer loading the component that uses useSearchParams
import dynamic from "next/dynamic"
const AgentBuildContent = dynamic(
  () => import("@/features/agents/components/agent-build-content"),
  {
    loading: () => <BuildPageLoading />,
    ssr: false,
  }
)

const AgentBuildPage = () => {
  return (
    <Suspense fallback={<BuildPageLoading />}>
      <AgentBuildContent mode="build" />
    </Suspense>
  )
}

export default AgentBuildPage
