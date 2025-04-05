import "server-only"
// Gets complete info of user

import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { createClient } from "@/lib/supabase/server"
import { eq } from "drizzle-orm"

export async function getUserInfo() {
  const client = await createClient()
  const { data, error } = await client.auth.getUser()

  if (error || !data.user) {
    console.error("Failed to get user info", error)
    return { data: null, error: "Not logged in" }
  }

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, data.user.id),
    with: {
      agents: true,
      subscriptions: true,
      agentRuntimeSessions: true,
      ongoingAgentRuntimeSessions: true,
    },
  })
  if (!user) {
    return { data: null, error: "User not found" }
  }
  return { data: user, error: null }
}
