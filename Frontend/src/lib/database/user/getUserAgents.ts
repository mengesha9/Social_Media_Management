import { db } from "@/db"
import { agentsTable } from "@/db/schema/agent/agent-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { eq } from "drizzle-orm"

export default async function getUserAgents(userId?: string) {
  if (!userId) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getUser()
    if (error) {
      throw new Error(error.message)
    }
    userId = data.user?.id
  }
  const agents = await db.query.agentsTable.findMany({
    where: eq(agentsTable.userId, userId),
  })
  return agents
}
