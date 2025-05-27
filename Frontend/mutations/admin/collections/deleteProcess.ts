"use server"

import { db, onboardingProcessTable } from "@squib/db"
import { businessGoalsTable } from "@squib/db/src/schema"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { eq } from "drizzle-orm"

export const deleteProcess = async (
  processId: string,
  userId?: string,
  businessGoalsId?: string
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

      const { data, error } = await adminClient.auth.admin.updateUserById(
        userId,
        {
          user_metadata: {
            pending_access: 2,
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

    if (businessGoalsId) {
      await db
        .delete(businessGoalsTable)
        .where(eq(businessGoalsTable.id, businessGoalsId))
    }

    // Delete the process
    await db
      .delete(onboardingProcessTable)
      .where(eq(onboardingProcessTable.id, processId))

    return { success: true, error: null }
  } catch (error) {
    console.error("Error deleting process:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}
