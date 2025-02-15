"use server"

import { db } from "@/db"
import { onboardingSchema } from "@/features/agents/lib/schemas"
import { createClient } from "@/lib/utils/supabase/server"
import { z } from "zod"
import { usersOnboardingTable } from "@/db/schema/user/user-schema"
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
    return {
      success: false,
      error: "not-logged-in",
    }
  }

  try {
    await db.insert(usersOnboardingTable).values({
      userId: data.user.id,
      industry: result.data.industry.map((e) => e.label),
      hours: hourLabelArray[result.data.hours],
      socialChannels: result.data.socialChannels.map((e) => e.label),
      priorities: result.data.priorities,
    })
  } catch (e) {
    console.log("oopsie", e)
    return {
      success: false,
      error: "failed-db-insert",
      description: e,
    }
  }
  const { data: updatedUserData, error } = await supabase.auth.updateUser({
    data: { onboard_complete: true },
  })
  if (error) {
    return { success: false, error: "update-user-meta", description: error }
  }
  return { success: true }
}
