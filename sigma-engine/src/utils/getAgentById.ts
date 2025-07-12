import { agentsTable, db, eq } from "@squib/db"
import { FullAgent } from "../types/agent"

export default async function getAgentById(
  id: string
): Promise<FullAgent | null> {
  const agent = await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, id),
    with: {
      character: true,
      settings: true,
      credentials: true,
      user: {
        with: {
          metadata: true,
        },
      },
    },
  })
  if (!agent) {
    return null
  }
  return agent as FullAgent
}
