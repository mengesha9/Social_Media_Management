import { db } from "@/db"
import { actionsTable } from "@/db/schema"
import { asc, desc, eq } from "drizzle-orm"

export async function getAgentActionDateBoundaries(agentId: string) {
  try {
    const [earliest, latest] = await Promise.all([
      db.query.actionsTable.findFirst({
        where: eq(actionsTable.agentId, agentId),
        orderBy: asc(actionsTable.createdAt),
      }),
      db.query.actionsTable.findFirst({
        where: eq(actionsTable.agentId, agentId),
        orderBy: desc(actionsTable.createdAt),
      }),
    ])
    return {
      data: { earliest: earliest?.createdAt, latest: latest?.createdAt },
      error: null,
    }
  } catch (error) {
    return { data: null, error: "Error getting agent action date boundaries" }
  }
}
