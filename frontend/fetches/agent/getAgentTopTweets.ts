import { db, agentTopTweetsTable, eq, agentsTable, type InferSelectModel } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

export async function getAgentTopTweets(agentId: string) {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return { data: null, error: "User not found" }
    }
    const userAgentIds = data.agents.map((agent: InferSelectModel<typeof agentsTable>) => agent.id)
    if (!userAgentIds.includes(agentId)) {
      return { data: null, error: "Agent not found" }
    }
    const tweets = await db.query.agentTopTweetsTable.findMany({
      where: eq(agentTopTweetsTable.agentId, agentId),
    })
    return { data: tweets, error: null }
  } catch (error) {
    return { data: null, error: "Failed to fetch top tweets" }
  }
}
