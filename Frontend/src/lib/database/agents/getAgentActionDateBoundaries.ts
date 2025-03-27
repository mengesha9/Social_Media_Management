import { db } from "@/db"
import { actionsTable } from "@/db/schema"
import { asc, eq } from "drizzle-orm"
import { desc } from "drizzle-orm"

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
    return { earliest: earliest?.createdAt, latest: latest?.createdAt }
  } catch (error) {
    console.error("Error getting agent action date boundaries", error)
    return { earliest: undefined, latest: undefined }
  }
}
