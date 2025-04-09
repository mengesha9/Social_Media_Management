import { AgentAnalyticsProvider } from "@/context/analytics-provider"
import { getAgentActionDateBoundaries } from "@/fetches/agent/getAgentActionDateBoundaries"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { ArrowLeftIcon } from "lucide-react"
import Link from "next/link"
import React, { Suspense } from "react"
import AnalyticsHeader from "./analytics-header"
import MetricsCharts from "./metrics/metrics-chart"
import AnalyticsBody from "./analytics-body"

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
  const [user, agentData, dateBoundaries] = await Promise.all([
    getUserInfo(),
    getAgentInfo(agentId),
    getAgentActionDateBoundaries(agentId),
  ])

  if (agentData.error || !agentData.data) {
    return <div>Error: {agentData.error}</div>
  }
  if (user.error || !user.data) {
    return <div>Error: {user.error}</div>
  }
  if (dateBoundaries.error || !dateBoundaries.data) {
    return <div>Error: {dateBoundaries.error}</div>
  }

  return (
    <AgentAnalyticsProvider
      id={agentId}
      initialAgentData={agentData.data}
      earliestActionDate={dateBoundaries.data.earliest}
      latestActionDate={dateBoundaries.data.latest}
      user={user.data}
    >
      <div className="flex h-full flex-col gap-6 pt-12 pb-6">
        <div className="flex flex-col gap-6">
          <Link
            className="text-muted-foreground hover:text-foreground group flex items-center gap-2 text-sm transition-colors duration-100"
            href="/dashboard/agents"
          >
            <ArrowLeftIcon className="h-4 w-4 translate-x-0.5 transition-transform duration-100 group-hover:-translate-x-0.5" />
            Back
          </Link>
          <AnalyticsHeader />
          <MetricsCharts agentId={agentId} />
          <AnalyticsBody />
        </div>
      </div>
    </AgentAnalyticsProvider>
  )
}

function AnalyticsPageSkeleton() {
  return <div>Loading...</div>
}
