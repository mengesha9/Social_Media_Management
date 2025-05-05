import { desc, eq, or } from "drizzle-orm"
import { actionsTable } from "@squib/db"
import { db } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"
import { and } from "drizzle-orm"

export default async function getAgentInitialActions(agentId: string) {
  const { data, error } = await getUserInfo()
  if (error || !data) {
    return { error: error, data: null }
  }

  if (!data.agents.find((agent) => agent.id === agentId)) {
    return { error: "Agent not found", data: null }
  }
  try {
    const [all, posts, replies, interactions] = await Promise.all([
      db.query.actionsTable.findMany({
        where: eq(actionsTable.agentId, agentId),
        orderBy: [desc(actionsTable.createdAt)],
        limit: 50,
      }),
      db.query.actionsTable.findMany({
        where: and(
          eq(actionsTable.agentId, agentId),
          eq(actionsTable.type, "post")
        ),
        orderBy: [desc(actionsTable.createdAt)],
        limit: 50,
      }),
      db.query.actionsTable.findMany({
        where: and(
          eq(actionsTable.agentId, agentId),
          eq(actionsTable.type, "reply")
        ),
        orderBy: [desc(actionsTable.createdAt)],
        limit: 50,
      }),
      db.query.actionsTable.findMany({
        where: and(
          eq(actionsTable.agentId, agentId),
          or(eq(actionsTable.type, "like"), eq(actionsTable.type, "repost"))
        ),
        orderBy: [desc(actionsTable.createdAt)],
        limit: 50,
      }),
    ])

    const res = {
      All: all,
      Posts: posts,
      Replies: replies,
      Interactions: interactions,
    }

    return { error: null, data: res }
  } catch (error) {
    console.error("Error fetching agent initial actions", error)
    return { error: "Error fetching agent initial actions", data: null }
  }
}
