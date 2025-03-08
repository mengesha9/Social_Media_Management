import { createClient } from "@/lib/utils/supabase/client"
import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { eq } from "drizzle-orm"

export const getAuthUser = async () => {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error) {
    return null
  }
  return data
}

export const getUserData = async (userId: string) => {
  const data = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userId),
  })
  return data
}
