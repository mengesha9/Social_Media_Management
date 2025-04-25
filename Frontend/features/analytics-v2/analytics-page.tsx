import { AgentAnalyticsProvider } from "@/context/analytics-provider"
import { getAgentActionDateBoundaries } from "@/fetches/agent/getAgentActionDateBoundaries"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { actionsTable } from "@squib/db/src/schema/actions/action-schema"
import { InferSelectModel } from "drizzle-orm"
import { Suspense } from "react"
import AnalyticsActivity from "./sections/analytics-activity"
import AnalyticsHeader from "./sections/analytics-header"

export type ActionType = "post" | "reply" | "like" | "repost"

export type FeedAction = InferSelectModel<typeof actionsTable>

export default function AnalyticsPage({
  params,
}: {
  params: Promise<{ agent_id: string }>
}) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Content params={params} />
    </Suspense>
  )
}

function Skeleton() {
  return <div>Loading...</div>
}

async function Content({ params }: { params: Promise<{ agent_id: string }> }) {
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
      <div className="flex flex-col gap-8">
        <AnalyticsHeader />
        {/* <AnalyticsMetrics timeFilter={} /> */}
        <AnalyticsActivity />
      </div>
    </AgentAnalyticsProvider>
  )
}
