import { db } from "@/db"
import { agentsTable } from "@/db/schema/agent/agent-schema"
import { usersTable } from "@/db/schema/user/user-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { eq } from "drizzle-orm"

export default async function getSidebarData() {
  const client = await createClient()
  const { data, error } = await client.auth.getUser()
  if (error) {
    console.error("Error getting user:", error)
    return null
  }
  if (!data.user) {
    console.warn("No user found")
    return null
  }
  const userData = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, data.user.id),
  })
  const agents = await db.query.agentsTable.findMany({
    where: eq(agentsTable.userId, data.user.id),
  })

  const agentCount = agents.length

  return {
    plan: userData?.plan,
    agentCount,
  }
}
