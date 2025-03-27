import { db } from "@/db"
import { agentTopTweetsTable } from "@/db/schema"
import { eq, InferSelectModel } from "drizzle-orm"

export async function getAgentTopTweets(id: string) {
  try {
    const tweets = await db.query.agentTopTweetsTable.findMany({
      where: eq(agentTopTweetsTable.agentId, id),
    })
    return { data: tweets, error: null }
  } catch (error) {
    console.error("Error in getAgentTopTweets:", error)
    return { data: [], error: error }
  }
}

export type AgentTopTweetsRow = InferSelectModel<typeof agentTopTweetsTable>
