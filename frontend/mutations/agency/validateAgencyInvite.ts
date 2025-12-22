"use server"

import { agencyInvitesTable, db, eq } from "@squib/db"

export async function validateAgencyInvite(token: string) {
  try {
    const invite = await db.query.agencyInvitesTable.findFirst({
      where: eq(agencyInvitesTable.token, token),
      with: {
        agency: true,
        agencyBucket: true,
        agent: true,
      },
    })

    if (!invite) {
      return { data: null, error: "Invite not found" }
    }

    if (invite.status === "accepted") {
      return { data: null, error: "Invite has already been accepted" }
    }

    if (invite.status === "expired" || new Date(invite.expiresAt) < new Date()) {
      await db
        .update(agencyInvitesTable)
        .set({ status: "expired" })
        .where(eq(agencyInvitesTable.id, invite.id))
      return { data: null, error: "Invite has expired" }
    }

    return { data: invite, error: null }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to validate invite",
    }
  }
}
