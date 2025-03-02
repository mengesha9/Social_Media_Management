import AgentTimelineLoadingSkeleton from "@/components/agents/analytics/agent-timeline-skeleton"
import AgentAnalytics from "@/features/agents/components/agent-analytics"
import { AgentAnalyticsProvider } from "@/hooks/use-agent-analytics"
import { getAgentActions } from "@/lib/database/agents/getAgentActions"
import { getAgentData } from "@/lib/database/agents/getAgentData"
import setUserViewedPage from "@/lib/database/user/setUserViewedPage"
import { Suspense } from "react"

interface Params {
  params: Promise<{ agent_id: string }>
}

export default async function page({ params }: Params) {
  return (
    <Suspense fallback={<AgentTimelineLoadingSkeleton />}>
      <AgentAnalyticsFetch params={params} />
    </Suspense>
  )
}

const AgentAnalyticsFetch = async ({ params }: Params) => {
  // await new Promise((resolve) => setTimeout(resolve, 1000))
  setUserViewedPage("hasMonitoredAgent")
  const id = (await params).agent_id
  const [agentData, agentActions] = await Promise.all([
    getAgentData(id),
    getAgentActions(id),
  ])
  await new Promise((resolve) => setTimeout(resolve, 1000))
  if (!agentData) {
    return <div>Agent not found</div>
  }
  if (!agentActions) {
    return <div>Agent actions not found</div>
  }
  return (
    <AgentAnalyticsProvider
      initialAgentData={agentData}
      initialAgentActions={agentActions}
      id={id}
    >
      <AgentAnalytics id={id} />
    </AgentAnalyticsProvider>
  )
}
