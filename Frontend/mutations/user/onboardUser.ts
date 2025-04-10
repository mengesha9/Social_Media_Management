"use server"

import { ONBOARDING_HOUR_LABEL_ARRAY } from "@/constants/user/onboarding-constants"
import { db } from "@/db"
import { usersOnboardingTable } from "@/db/schema"
import { createClient } from "@/lib/supabase/server"
import { onboardingSchema } from "@/schemas/accounts/onboarding-schema"
import { z } from "zod"

export default async function onboardUser(
  values: z.infer<typeof onboardingSchema>
) {
  const result = onboardingSchema.safeParse(values)
  if (!result.success) {
    return { data: null, error: "invalid_input" }
  }
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (!data.user || error) {
    return { data: null, error: "not-logged-in" }
  }
  try {
    await db.insert(usersOnboardingTable).values({
      userId: data.user.id,
      industry: result.data.industry.map((e) => e.label),
      hours: ONBOARDING_HOUR_LABEL_ARRAY[result.data.hours],
      socialChannels: result.data.socialChannels.map((e) => e.label),
      priorities: result.data.priorities,
      hasBuiltFirstAgent: false,
      hasStartedAgent: false,
      hasMonitoredAgent: false,
    })
    const { error } = await supabase.auth.updateUser({
      data: { onboard_complete: true },
    })

    if (error) {
      console.error("Failed to update user metadata:", error)
      return {
        data: null,
        error: "update-user-meta",
      }
    }
    await supabase.auth.refreshSession()
    return { data: true, error: null }
  } catch (error) {
    console.error("Failed to onboard user:", error)
    if (
      error instanceof Error &&
      error.message.includes("could not open relation")
    ) {
      return {
        data: null,
        error:
          "RLS policy error. Please ensure RLS is properly configured for the user_onboarding table.",
      }
    }
    return {
      data: null,
      error: `Failed to onboard user: ${error}`,
    }
  }
}
