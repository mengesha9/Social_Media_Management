import { db } from "@/db"
import { agentsTable } from "@/db/schema/agent/agent-schema"
import { usersTable } from "@/db/schema/user/user-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { eq } from "drizzle-orm"

export default async function getUserAgents(userId?: string) {
  if (!userId) {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getUser()
    if (error) {
      console.error("Error getting user:", error)
      return { agents: [], plan: "free" }
    }
    if (!data.user) {
      console.warn("No user found")
      return { agents: [], plan: "free" }
    }
    userId = data.user.id
    console.log("data", data)
    console.log("Got user ID:", userId)
  }

  try {
    const [user, agents] = await Promise.all([
      db.query.usersTable.findFirst({
        where: eq(usersTable.id, userId),
      }),
      db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, userId),
      }),
    ])
    return { agents, plan: user?.plan || "free" }
  } catch (error) {
    console.error("Error fetching agents:", error)
    return { agents: [], plan: "free" }
  }
}
