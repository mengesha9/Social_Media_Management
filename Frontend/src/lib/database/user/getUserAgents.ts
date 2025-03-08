import { db } from "@/db"
import { agentsTable } from "@/db/schema/agent/agent-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { eq } from "drizzle-orm"

export default async function getUserAgents(userId?: string) {
  if (!userId) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getUser()
    if (error) {
      console.error("Error getting user:", error)
      throw new Error(error.message)
    }
    if (!data.user) {
      console.warn("No user found")
      return []
    }
    userId = data.user.id
    console.log("data", data)
    console.log("Got user ID:", userId)
  }

  try {
    const agents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
    })
    console.log("Found agents:", agents)
    return agents
  } catch (error) {
    console.error("Error fetching agents:", error)
    throw error
  }
}
