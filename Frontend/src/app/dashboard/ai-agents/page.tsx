import { AllAgentsSkeleton } from "@/components/agents/sections/main/all-agents-skeleton"
import PageLayout from "@/components/layout/page-layout"
import DashboardSidebar from "@/components/ui/sidebar/dashboard-sidebar"
import { AgentStatusProvider } from "@/context/agent-status-provider"
import AgentFeedClient, {
  AgentPageHeader,
} from "@/features/agents/components/agent-feed-client"
import EmailVerifyAlert from "@/features/agents/components/email-verify-alert"
import { getUserInfo } from "@/lib/database/user/getUserInfo"
import { redirect } from "next/navigation"
import { Suspense } from "react"

const AiAgentsPage = async () => {
  return (
    <PageLayout gap="md" paddingBottom="sm">
      <div className="flex">
        <div className="flex-grow flex flex-col gap-4">
          <Suspense fallback={<AllAgentsSkeleton />}>
            <AgentFetch />
          </Suspense>
        </div>
        <DashboardSidebar />
      </div>
    </PageLayout>
  )
}

const AgentFetch = async () => {
  const user = await getUserInfo()
  if (!user) {
    redirect("/accounts/sign-in")
  }

  return (
    <>
      <AgentStatusProvider
        agentIds={user.agents?.map((agent) => agent.id) || []}
        user={user}
      >
        <AgentPageHeader />
        <EmailVerifyAlert />
        <AgentFeedClient agents={user.agents || []} />
      </AgentStatusProvider>
    </>
  )
}

export default AiAgentsPage
