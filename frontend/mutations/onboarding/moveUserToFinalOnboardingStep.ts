"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import {
  agentsTable,
  and,
  charactersTable,
  db,
  eq,
  InferSelectModel,
  ne,
  onboardingTable,
  postFeedbackDisplayTable,
} from "@squib/db"

export const moveUserToFinalOnboardingStep = async (agentId: string) => {
  const { data: user, error } = await getUserInfo({ withOnboarding: true })
  const supabase = await createClient()
  if (error || !user) {
    return { error: "User not found" }
  }
  if (!user.onboarding) {
    return { error: "User has not completed the refinement process" }
  }
  const foundOnboarding = user.onboarding.find(
    (onboarding: InferSelectModel<typeof onboardingTable>) => onboarding.agentId === agentId,
  )
  if (!foundOnboarding) {
    return { error: "Onboarding not found" }
  }

  const agent = await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, foundOnboarding.agentId!),
  })
  if (!agent) {
    return { error: "Agent not found" }
  }

  await Promise.all([
    db
      .update(agentsTable)
      .set({
        isDraft: false,
      })
      .where(eq(agentsTable.id, foundOnboarding.agentId!)),
    // NOTE: DO NOT delete onboarding data - it's needed for settings editing
    // Users need to be able to edit their onboarding responses in settings
    // db.delete(onboardingTable).where(eq(onboardingTable.id, foundOnboarding.id)),
    db.delete(postFeedbackDisplayTable).where(eq(postFeedbackDisplayTable.agentId, agentId)),
    db
      .delete(charactersTable)
      .where(and(eq(charactersTable.agentId, agentId), ne(charactersTable.id, agent.characterId!))),
  ])
  const { error: updateError } = await supabase.auth.updateUser({
    data: { pending_access: 3 },
  })

  if (updateError) {
    return { error: "Failed to update user" }
  }
  return { success: true }
}
