"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"

export const moveUserToFinalOnboardingStep = async () => {
  const { data: user, error } = await getUserInfo({ withOnboarding: true })
  const supabase = await createClient()
  if (error || !user) {
    return { error: "User not found" }
  }
  if (!user.onboarding || user.onboarding.refinementCount <= 0) {
    return { error: "User has not completed the refinement process" }
  }
  const { error: updateError } = await supabase.auth.updateUser({
    data: { pending_access: 3 },
  })
  if (updateError) {
    return { error: "Failed to update user" }
  }
  return { success: true }
}
