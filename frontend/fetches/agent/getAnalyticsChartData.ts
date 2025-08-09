import { agentMetricsTable, asc, db, eq, agentsTable, type InferSelectModel } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

export default async function getAnalyticsChartData(agentId: string) {
  try {
    const { data, error } = await getUserInfo({ withAgents: true })
    if (error || !data) {
      return { data: [], error: "Error fetching user info" }
    }
    if (!data.agents.find((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)) {
      return { data: [], error: "Agent not found" }
    }
    const agent = data.agents.find((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)
    if (!agent) {
      return { data: [], error: "Agent not found" }
    }

    // last 4 weeks of data
    const chartData = await db.query.agentMetricsTable.findMany({
      where: eq(agentMetricsTable.credentialsId, agent.credentialsId!),
      orderBy: [asc(agentMetricsTable.time)],
      limit: 112,
    })

    return { data: chartData, error: null }
  } catch (error) {
    console.error(error)
    return { data: [], error: "Error fetching analytics chart data" }
  }
}
