import { createClient } from "@/lib/supabase/server"
import { db, eq, usersTable } from "@squib/db"

export async function getUserPlanUpdate() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (!data.user || error) {
    return { data: null, error: "Not logged in" }
  }

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, data.user.id),
  })
  if (!user) {
    return { data: null, error: "User not found" }
  }
  return { data: user.plan, error: null }
}
