"use server"

import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"

export const updateUserPendingAccess = async (
  userId: string,
  pendingAccess: number
): Promise<{ success: boolean; error?: string }> => {
  try {
    const SUPABASE_URL = getPrivateEnv("NEXT_PUBLIC_SUPABASE_URL")
    const SUPABASE_SERVICE_ROLE = getPrivateEnv("SUPABASE_SERVICE_ROLE_KEY")

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE) {
      console.error("Supabase credentials are not set")
      return { success: false, error: "Supabase credentials are not set" }
    }

    // Create admin client directly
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

    const { data, error } = await adminClient.auth.admin.updateUserById(
      userId,
      {
        user_metadata: {
          pending_access: pendingAccess,
        },
      }
    )

    if (error) {
      console.error("Error updating user pending access:", error)
      return { success: false, error: error.message }
    }

    if (!data.user) {
      return { success: false, error: "User not found" }
    }

    return { success: true }
  } catch (error) {
    console.error(error)
    return { success: false, error: "Failed to update user pending access" }
  }
}
