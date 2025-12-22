"use server"

import { agencyInvitesTable, and, clientAgentAccessTable, db, eq } from "@squib/db"

export async function acceptAgencyInvite(
  inviteId: string,
  userId: string,
  credentialsId?: string,
  agentId?: string,
) {
  try {
    const invite = await db.query.agencyInvitesTable.findFirst({
      where: eq(agencyInvitesTable.id, inviteId),
    })

    if (!invite) {
      return { error: "Invite not found" }
    }

    if (invite.status !== "pending") {
      return { error: "Invite has already been accepted or expired" }
    }

    if (new Date(invite.expiresAt) < new Date()) {
      await db
        .update(agencyInvitesTable)
        .set({ status: "expired" })
        .where(eq(agencyInvitesTable.id, inviteId))
      return { error: "Invite has expired" }
    }

    const hasDashboardAccess =
      invite.inviteType === "onboarding_oauth_dashboard" || invite.inviteType === "oauth_dashboard"

    await db.transaction(async (tx) => {
      if (hasDashboardAccess && agentId) {
        const [existingAccess] = await tx
          .select()
          .from(clientAgentAccessTable)
          .where(
            and(
              eq(clientAgentAccessTable.userId, userId),
              eq(clientAgentAccessTable.agentId, agentId),
            ),
          )
          .limit(1)

        if (!existingAccess) {
          await tx.insert(clientAgentAccessTable).values({
            userId: userId,
            agentId: agentId,
            accessType: "read_only",
          })
        }
      }

      await tx
        .update(agencyInvitesTable)
        .set({
          status: "accepted",
          acceptedAt: new Date(),
          acceptedBy: userId,
        })
        .where(eq(agencyInvitesTable.id, inviteId))
    })

    return { error: null }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to accept invite",
    }
  }
}
