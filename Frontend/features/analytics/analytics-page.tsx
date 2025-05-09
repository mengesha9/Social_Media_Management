import { AgentAnalyticsProvider } from "@/context/analytics-provider"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { ArrowLeftIcon } from "lucide-react"
import Link from "next/link"
import { Suspense } from "react"
import AnalyticsBody from "./analytics-body"
import AnalyticsHeader, {
  AnalyticsHeaderSkeleton,
} from "./header/analytics-header"
import MetricsCharts from "./metrics/metrics-chart"
import getAgentInitialActions from "@/fetches/agent/getAgentInitialActions"
import AnalyticsBodySkeleton from "./analytics-body-skeleton"

export default function AnalyticsPage({
  params,
}: {
  params: Promise<{ agent_id: string }>
}) {
  return (
    <Suspense fallback={<AnalyticsPageSkeleton />}>
      <AnalyticsPageInner params={params} />
    </Suspense>
  )
}

async function AnalyticsPageInner({
  params,
}: {
  params: Promise<{ agent_id: string }>
}) {
  const agentId = (await params).agent_id
  const [user, agentData, agentActions] = await Promise.all([
    getUserInfo(),
    getAgentInfo(agentId),
    getAgentInitialActions(agentId),
  ])

  if (agentData.error || !agentData.data) {
    return <div>Error: {agentData.error}</div>
  }
  if (user.error || !user.data) {
    return <div>Error: {user.error}</div>
  }
  if (agentActions.error || !agentActions.data) {
    return <div>Error: {agentActions.error}</div>
  }

  return (
    <AgentAnalyticsProvider
      id={agentId}
      initialAgentData={agentData.data}
      initialActions={agentActions.data}
      user={user.data}
    >
      <div className="flex h-full flex-col gap-6 pt-4 pb-6">
        <div className="flex flex-col gap-6">
          <Link
            className="text-muted-foreground hover:text-foreground group flex items-center gap-2 text-sm transition-colors duration-100 max-md:hidden"
            href="/dashboard/agents"
          >
            <ArrowLeftIcon className="h-4 w-4 translate-x-0.5 transition-transform duration-100 group-hover:-translate-x-0.5" />
            Back
          </Link>
          <AnalyticsHeader />
          {/* <MetricsCharts agentId={agentId} /> */}
          <AnalyticsBody />
        </div>
      </div>
    </AgentAnalyticsProvider>
  )
}

export function AnalyticsPageSkeleton() {
  return (
    <div className="flex h-full flex-col gap-6 pt-4 pb-6">
      <div className="flex flex-col gap-6">
        <Link
          className="text-muted-foreground hover:text-foreground group flex items-center gap-2 text-sm transition-colors duration-100 max-md:hidden"
          href="/dashboard/agents"
        >
          <ArrowLeftIcon className="h-4 w-4 translate-x-0.5 transition-transform duration-100 group-hover:-translate-x-0.5" />
          Back
        </Link>
        <AnalyticsHeaderSkeleton />
        {/* <MetricsCharts agentId={agentId} /> */}
        <AnalyticsBodySkeleton />
      </div>
    </div>
  )
}
