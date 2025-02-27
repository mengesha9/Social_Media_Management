import { db } from "@/db"
import { agentsTable } from "@/db/schema/agent/agent-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { and, eq } from "drizzle-orm"

export async function getAgentData(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error) {
    console.error("Error getting user:", error)
    return null
  }
  if (!data.user) {
    console.warn("No user found")
    return null
  }

  try {
    const res = await db.query.agentsTable.findFirst({
      where: and(eq(agentsTable.id, id), eq(agentsTable.userId, data.user.id)),
    })
    return res
  } catch (error) {
    console.error("Error getting agent data:", error)
    return null
  }
}
