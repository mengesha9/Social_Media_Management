import { db } from "@/db"
import { agentsTable } from "@/db/schema/agent/agent-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { desc, eq, sql } from "drizzle-orm"

export default async function getOverviewAgentsData() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (!data.user) {
    console.error("Error getting user:", error)
    return null
  }

  const userId = data.user.id

  try {
    const [agents, totalCount] = await Promise.all([
      db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, userId),
        orderBy: desc(agentsTable.updatedAt),
        limit: 6,
      }),
      db
        .select({ count: sql<number>`count(*)` })
        .from(agentsTable)
        .where(eq(agentsTable.userId, userId))
        .then((result) => result[0].count),
    ])

    return { agents, totalCount }
  } catch (error) {
    console.error("Error fetching agents:", error)
    return null
  }
}
