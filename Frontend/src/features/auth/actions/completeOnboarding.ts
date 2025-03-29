"use server"

import { db } from "@/db"
import { usersOnboardingTable } from "@/db/schema/user/user-schema"
import { onboardingSchema } from "@/features/agents/lib/schemas"
import { createClient } from "@/lib/utils/supabase/server"
import { z } from "zod"
import { hourLabelArray } from "../constants"

export default async function completeOnboarding(
  values: z.infer<typeof onboardingSchema>
) {
  const result = onboardingSchema.safeParse(values)

  if (!result.success) {
    return {
      success: false,
      error: result.error.message,
    }
  }
  
  const supabase = await createClient()
  const { data, error: authError } = await supabase.auth.getUser()
  
  if (authError || !data.user) {
    console.error("Auth error or no user:", authError)
    return {
      success: false,
      error: "not-logged-in",
    }
  }

  try {
    // Insert onboarding data
    await db.insert(usersOnboardingTable).values({
      userId: data.user.id,
      industry: result.data.industry.map((e) => e.label),
      hours: hourLabelArray[result.data.hours],
      socialChannels: result.data.socialChannels.map((e) => e.label),
      priorities: result.data.priorities,
    })
    
    // Update user metadata to mark onboarding as complete
    const { error } = await supabase.auth.updateUser({
      data: { onboard_complete: true },
    })
    
    if (error) {
      console.error("Failed to update user metadata:", error)
      return { 
        success: false, 
        error: "update-user-meta", 
        description: error 
      }
    }
    
    // Force refresh the session to ensure changes are immediately available
    const { error: refreshError } = await supabase.auth.refreshSession()
    if (refreshError) {
      console.error("Failed to refresh session:", refreshError)
      // Continue anyway, as the metadata update succeeded
    }
    
    return { success: true }
  } catch (e) {
    console.error("Database error during onboarding completion:", e)
    return {
      success: false,
      error: "failed-db-insert",
      description: e,
    }
  }
}
