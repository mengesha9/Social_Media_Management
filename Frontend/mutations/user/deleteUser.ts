"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createAdminClient } from "@/lib/supabase/admin"

export const deleteUser = async () => {
  try {
    const { data, error } = await getUserInfo()
    if (!data || error) {
      return { data: null, error: "Not logged in" }
    }

    const { supabase, error: supabaseError } = await createAdminClient()
    if (supabaseError || !supabase) {
      console.error(supabaseError)
      return { data: null, error: "Failed to delete authentication record" }
    }

    // TODO: Make sure we have all of the postgres functions to make this happen.
    await supabase.auth.admin.deleteUser(data.id)

    // await db.delete(authUsers).where(eq(authUsers.id, data.id))

    return { data: null, error: null }
  } catch (error) {
    return { data: null, error: "Failed to delete user" }
  }
}
