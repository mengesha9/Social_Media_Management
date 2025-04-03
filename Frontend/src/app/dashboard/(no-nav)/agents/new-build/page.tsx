"use client"

import Logo from "@/components/interface/logo/logo"
import AgentNavigation from "@/components/navigation/agent-navigation"
import LayoutPage, {
  LayoutPageContent,
} from "@/components/new-dashboard/layouts/layout-page"
import dynamic from "next/dynamic"
import { Suspense } from "react"

const LoadingState = () => (
  <LayoutPage className="w-screen">
    <div className="col-span-1" />
    <LayoutPageContent className="col-span-10 lg:col-span-10 mt-8 flex flex-col gap-12">
      <div className="flex flex-row justify-between items-center z-50 w-full">
        <Logo href="/dashboard/ai-agents" />
        <AgentNavigation />
      </div>
      <div className="flex flex-col justify-center mt-48 gap-4 w-full">
        <div className="flex justify-center items-center p-12">
          <div className="h-12 w-12 rounded-full animate-spin border-4 border-gray-200 border-t-purple-600"></div>
        </div>
      </div>
    </LayoutPageContent>
    <div className="col-span-1" />
  </LayoutPage>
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
