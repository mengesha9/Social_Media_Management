import { db } from "@/db"
import { getUserInfo } from "../user/getUserInfo"
import { eq } from "drizzle-orm"
import { agentTopTweetsTable } from "@/db/schema"

export async function getAgentTopTweets(agentId: string) {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return { data: null, error: "User not found" }
    }
    const userAgentIds = data.agents.map((agent) => agent.id)
    if (!userAgentIds.includes(agentId)) {
      return { data: null, error: "Agent not found" }
    }
    const tweets = await db.query.agentTopTweetsTable.findMany({
      where: eq(agentTopTweetsTable.agentId, agentId),
    })
    return { data: tweets, error: null }
  } catch (error) {
    console.error("Error in getAgentTopTweets:", error)
    return { data: null, error: "Failed to fetch top tweets" }
  }
}
