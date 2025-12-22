"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { acceptAgencyInvite } from "@/mutations/agency/acceptAgencyInvite"
import {
  agencyInvitesTable,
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

export const moveUserToFinalOnboardingStep = async (agentId: string, inviteToken?: string) => {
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

  // Check if this is an invite requiring OAuth - if so, keep as draft
  let shouldSetDraftFalse = true
  if (inviteToken) {
    const invite = await db.query.agencyInvitesTable.findFirst({
      where: eq(agencyInvitesTable.token, inviteToken),
    })

    const inviteTypesRequiringOAuth = ["onboarding_oauth_dashboard", "onboarding_oauth"]

    if (invite && inviteTypesRequiringOAuth.includes(invite.inviteType)) {
      shouldSetDraftFalse = false
    }
  }

  await Promise.all([
    db
      .update(agentsTable)
      .set({
        isDraft: !shouldSetDraftFalse,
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

  if (inviteToken) {
    const invite = await db.query.agencyInvitesTable.findFirst({
      where: eq(agencyInvitesTable.token, inviteToken),
    })

    if (invite && invite.status === "pending") {
      const inviteTypesRequiringOAuth = ["onboarding_oauth_dashboard", "onboarding_oauth"]

      if (invite.inviteType === "onboarding_only") {
        const acceptResult = await acceptAgencyInvite(invite.id, user.id, undefined, agentId)
        if (acceptResult.error) {
          console.error("Failed to accept agency invite:", acceptResult.error)
          return { error: `Failed to accept invite: ${acceptResult.error}` }
        }
      }

      const requiresOAuth = inviteTypesRequiringOAuth.includes(invite.inviteType)
      return {
        error: null,
        inviteData: {
          requiresOAuth,
          inviteType: invite.inviteType,
          platform: invite.platform,
        },
      }
    }
  }

  return { error: null }
}
