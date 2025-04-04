// Gets complete info of user

import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { createClient } from "@/new-src/utils/supabase/server"
import { eq } from "drizzle-orm"

/**
 * Get the user data
 * @param userId - The user ID
 * @returns The user data
 */
export async function getUserData(userId?: string) {
  let userDatabaseId: string
  if (!userId) {
    const client = await createClient()
    const user = await client.auth.getUser()
    if (!user.data.user) {
      throw new Error("User not found")
    }
    userDatabaseId = user.data.user.id
  } else {
    userDatabaseId = userId
  }
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userDatabaseId),
    with: {
      agents: true,
      subscriptions: true,
      agentRuntimeSessions: true,
      ongoingAgentRuntimeSessions: true,
    },
  })
  return user
}

/**
 * The user data type
 */
export type UserData = NonNullable<Awaited<ReturnType<typeof getUserData>>>
