"use client"

import { Suspense } from "react"
import PageLayout from "@/components/layout/page-layout"
import SectionLayout from "@/components/layout/section-layout"
import Logo from "@/components/interface/logo/logo"
import AgentNavigation from "@/components/navigation/agent-navigation"
import dynamic from "next/dynamic"

const LoadingState = () => (
  <PageLayout>
    <SectionLayout
      flexDirection="row"
      className="justify-between items-center z-50"
      horizontalPadding="none"
    >
      <Logo href="/dashboard/ai-agents" />
      <AgentNavigation />
    </SectionLayout>
    <SectionLayout
      flexDirection="column"
      horizontalPadding="none"
      className="mt-12"
    >
      <div className="flex justify-center items-center p-12">
        <div className="h-12 w-12 rounded-full animate-spin border-4 border-gray-200 border-t-blue-600"></div>
      </div>
    </SectionLayout>
  </PageLayout>
)

// Use dynamic import to defer loading the component that uses useSearchParams
const NewBuildContent = dynamic(
  () => import("@/features/agents/components/new-build-content"),
  {
    loading: () => <LoadingState />,
    ssr: false,
  }
)

export default function Page() {
  return (
    <Suspense fallback={<LoadingState />}>
      <NewBuildContent />
    </Suspense>
  )
}
