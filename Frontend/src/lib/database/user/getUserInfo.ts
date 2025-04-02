// Gets complete info of user

import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { eq } from "drizzle-orm"

export async function getUserInfo(userId?: string) {
  let userDbId: string
  if (!userId) {
    const client = await createClient()
    const user = await client.auth.getUser()
    if (!user.data.user) {
      throw new Error("User not found")
    }
    userDbId = user.data.user.id
  } else {
    userDbId = userId
  }
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userDbId),
    with: {
      agents: true,
      subscriptions: true,
      agentRuntimeSessions: true,
      ongoingAgentRuntimeSessions: true,
    },
  })
  return user
}

export type UserInfo = NonNullable<Awaited<ReturnType<typeof getUserInfo>>>
