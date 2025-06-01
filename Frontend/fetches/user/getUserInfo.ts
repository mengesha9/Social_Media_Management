import "server-only"
// Gets complete info of user

import { db, usersTable } from "@squib/db"
import { createClient } from "@/lib/supabase/server"
import { eq } from "drizzle-orm"

export async function getUserInfo() {
  const client = await createClient()
  const { data, error } = await client.auth.getUser()

  if (error || !data.user) {
    return { data: null, error: "Not logged in" }
  }

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, data.user.id),
    with: {
      agents: true,
      agentRuntimeSessions: true,
      ongoingAgentRuntimeSessions: true,
      business: true,
      onboardingProcess: true,
    },
  })
  if (!user) {
    return { data: null, error: "User not found" }
  }
  return { data: user, error: null }
}
