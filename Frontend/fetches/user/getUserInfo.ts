import "server-only"
// Gets complete info of user

import { db, usersTable, eq } from "@squib/db"
import { createClient } from "@/lib/supabase/server"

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
      business: true,
      onboardingProcess: true,
    },
  })

  if (!user) {
    return { data: null, error: "User not found" }
  }
  let returnedUser = {
    ...user,
    metadata: data.user.user_metadata,
  }
  if (user.onboardingProcess) {
    returnedUser.onboardingProcess = {
      ...user.onboardingProcess,
      credentials: {
        ...user.onboardingProcess?.credentials,
        twitterPassword:
          user.onboardingProcess?.credentials.twitterPassword.slice(0, 10) +
          "...",
      },
    }
  }

  return { data: returnedUser, error: null }
}
