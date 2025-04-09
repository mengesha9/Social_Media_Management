import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { createClient } from "@/lib/supabase/server"
import { eq } from "drizzle-orm"

// not using getUserInfo to avoid joins (spliiting ms but still)
export async function getUserPlanUpdate() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (!data.user || error) {
    console.error(error)
    return { data: null, error: "Not logged in" }
  }

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, data.user.id),
  })
  if (!user) {
    console.error("User not found")
    return { data: null, error: "User not found" }
  }
  return { data: user.plan, error: null }
}
