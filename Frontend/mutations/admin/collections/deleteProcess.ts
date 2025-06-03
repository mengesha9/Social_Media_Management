"use server"

import { businessesTable, db, processTable } from "@squib/db"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { eq } from "drizzle-orm"

export const deleteProcess = async (
  processId: string,
  userId?: string,
  businessId?: string
): Promise<{
  success: boolean
  error: string | null
}> => {
  try {
    if (userId) {
      const { SUPABASE_URL, SUPABASE_SERVICE_ROLE } = {
        SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
        SUPABASE_SERVICE_ROLE: process.env.SUPABASE_SERVICE_ROLE_KEY,
      }

      if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE) {
        return { success: false, error: "Supabase credentials are not set" }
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

      const { data: userData, error: userError } =
        await adminClient.auth.admin.getUserById(userId)

      if (userError) {
        return { success: false, error: userError.message }
      }

      const currentPendingAccess = userData.user?.user_metadata.pending_access

      if (currentPendingAccess === 2) {
        const { data, error } = await adminClient.auth.admin.updateUserById(
          userId,
          {
            user_metadata: {
              pending_access: 1,
            },
          }
        )

        if (error) {
          return { success: false, error: error.message }
        }

        if (!data.user) {
          return { success: false, error: "User not found" }
        }
      }
    }

    if (businessId) {
      await db.delete(businessesTable).where(eq(businessesTable.id, businessId))
    }

    // Delete the process
    await db.delete(processTable).where(eq(processTable.id, processId))

    return { success: true, error: null }
  } catch (error) {
    console.error("Error deleting process:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}
