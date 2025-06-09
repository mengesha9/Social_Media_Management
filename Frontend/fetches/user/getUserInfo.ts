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
  const returnedUser = {
    ...user,
    onboardingProcess: {
      ...user.onboardingProcess,
      credentials: {
        twitterUsername: user.onboardingProcess?.credentials.twitterUsername,
        twitterEmail: user.onboardingProcess?.credentials.twitterEmail,
        twitterPassword: user.onboardingProcess?.credentials.twitterPassword
          ? "hidden password"
          : "",
      },
    },
    metadata: data.user.user_metadata,
  }
  return { data: returnedUser, error: null }
}
