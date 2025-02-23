import AgentAnalytics from "@/features/agents/components/agent-analytics"
import { AgentAnalyticsProvider } from "@/hooks/use-agent-analytics"
import { getAgentActions } from "@/lib/database/agents/getAgentActions"
import { getAgentData } from "@/lib/database/agents/getAgentData"
import { Suspense } from "react"

interface Params {
  params: Promise<{ agent_id: string }>
}

export default async function page({ params }: Params) {
  return (
    <Suspense fallback={<AgentAnalyticsSkeleton />}>
      <AgentAnalyticsFetch params={params} />
    </Suspense>
  )
}

const AgentAnalyticsFetch = async ({ params }: Params) => {
  // await new Promise((resolve) => setTimeout(resolve, 1000))
  const id = (await params).agent_id
  const [agentData, agentActions] = await Promise.all([
    getAgentData(id),
    getAgentActions(id),
  ])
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

const AgentAnalyticsSkeleton = () => {
  return (
    <div className="flex items-center justify-between mb-8">
      <div className="flex items-center gap-2">
        <div className="w-48 h-8 bg-gray-200 rounded-full" />
        <div className="w-16 h-5 bg-gray-200 rounded-full" />
      </div>
      <div className="flex items-center gap-2">
        <div className="h-9 rounded-md w-24 bg-gray-200" />
        <div className="h-9 rounded-md w-32 bg-gray-200" />
      </div>
    </div>
  )
}
