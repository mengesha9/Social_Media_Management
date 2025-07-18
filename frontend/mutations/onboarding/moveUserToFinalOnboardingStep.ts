"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { agentsTable, db, eq, onboardingTable } from "@squib/db"

export const moveUserToFinalOnboardingStep = async (agentId: string) => {
  const { data: user, error } = await getUserInfo({ withOnboarding: true })
  const supabase = await createClient()
  if (error || !user) {
    return { error: "User not found" }
  }
  if (!user.onboarding) {
    return { error: "User has not completed the refinement process" }
  }
  const foundOnboarding = user.onboarding.find((onboarding) => onboarding.agentId === agentId)
  if (!foundOnboarding) {
    return { error: "Onboarding not found" }
  }

  await Promise.all([
    db
      .update(agentsTable)
      .set({
        isDraft: false,
      })
      .where(eq(agentsTable.id, foundOnboarding.agentId!)),
    db.delete(onboardingTable).where(eq(onboardingTable.id, foundOnboarding.id)),
  ])
  const { error: updateError } = await supabase.auth.updateUser({
    data: { pending_access: 3 },
  })

  if (updateError) {
    return { error: "Failed to update user" }
  }
  return { success: true }
}
