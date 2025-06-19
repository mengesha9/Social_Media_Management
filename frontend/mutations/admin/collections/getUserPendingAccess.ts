"use server"

import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"

export const getUserPendingAccess = async (
  userId: string
): Promise<{
  data: number | null
  error: string | null
}> => {
  try {
    const SUPABASE_URL = getPrivateEnv("NEXT_PUBLIC_SUPABASE_URL")
    const SUPABASE_SERVICE_ROLE = getPrivateEnv("SUPABASE_SERVICE_ROLE_KEY")

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE) {
      console.error("Supabase credentials are not set")
      return { data: null, error: "Supabase credentials are not set" }
    }

    const adminClient = createSupabaseClient(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    )

    const { data, error } = await adminClient.auth.admin.getUserById(userId)

    if (error) {
      console.error("Error getting user pending access:", error)
      return { data: null, error: error.message }
    }

    if (!data.user) {
      return { data: null, error: "User not found" }
    }

    const pendingAccess = data.user.user_metadata?.pending_access

    return { data: pendingAccess, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Failed to get user pending access" }
  }
}
