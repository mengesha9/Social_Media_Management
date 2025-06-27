import "server-only"
// Gets complete info of user

import { db, usersTable, eq } from "@squib/db"
import { createClient } from "@/lib/supabase/server"

export async function getUserInfo(
  optionalProperties: {
    withOnboarding?: boolean
    withPostFeedbackDisplay?: boolean
  } = { withOnboarding: false, withPostFeedbackDisplay: false }
) {
  const client = await createClient()
  const { data, error } = await client.auth.getUser()

  if (error || !data.user) {
    return { data: null, error: "Not logged in" }
  }

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, data.user.id),
    with: {
      agents: true,
      onboarding: optionalProperties.withOnboarding ? true : undefined,
      postFeedbackDisplay: optionalProperties.withPostFeedbackDisplay
        ? true
        : undefined,
    },
  })

  if (!user) {
    return { data: null, error: "User not found" }
  }
  let returnedUser = {
    ...user,
    metadata: data.user.user_metadata,
  }

  return { data: returnedUser, error: null }
}
