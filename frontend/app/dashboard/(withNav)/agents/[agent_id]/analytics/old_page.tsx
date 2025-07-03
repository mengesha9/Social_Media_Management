import AnalyticsPage from "@/features/analytics/analytics-page"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
import { getUserInfo } from "@/fetches/user/getUserInfo"
export default async function page({
  params,
}: {
  params: Promise<{ agent_id: string }>
}) {
  const agentId = (await params).agent_id
  const [user, agentData] = await Promise.all([
    getUserInfo(),
    getAgentInfo(agentId, { withActions: true }),
  ])
  if (user.error || !user.data) {
    return <div>Error: {user.error}</div>
  }
  if (agentData.error || !agentData.data) {
    return <div>Error: {agentData.error}</div>
  }

  return (
    <AgentAnalyticsProvider
      id={agentId}
      initialAgentData={agentData.data}
      initialUser={user.data}
    />
  )
}
