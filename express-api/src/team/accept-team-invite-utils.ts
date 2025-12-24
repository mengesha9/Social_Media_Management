import {
  agencyTeamMemberInvitesTable,
  agencyUserRolesTable,
  bucketToUsersTable,
  db,
  eq,
  usersTable,
} from "@squib/db"
import { TRPCError } from "@trpc/server"

export async function validateTeamInviteByToken(token: string) {
  const invite = await db.query.agencyTeamMemberInvitesTable.findFirst({
    where: eq(agencyTeamMemberInvitesTable.token, token),
    with: {
      agency: {
        columns: {
          id: true,
          name: true,
        },
      },
      createdByUser: true,
    },
  })

  if (!invite) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Invite not found",
    })
  }

  if (invite.status === "accepted") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invite has already been accepted",
    })
  }

  if (invite.status === "expired" || new Date(invite.expiresAt) < new Date()) {
    if (invite.status === "pending") {
      await db
        .update(agencyTeamMemberInvitesTable)
        .set({ status: "expired" })
        .where(eq(agencyTeamMemberInvitesTable.id, invite.id))
    }
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invite has expired",
    })
  }

  return invite
}

export async function acceptTeamInviteUtil(token: string, userId: string) {
  const invite = await validateTeamInviteByToken(token)

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userId),
  })

  if (!user) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "User not found",
    })
  }

  if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Email does not match invite",
    })
  }

  if (user.agencyId) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "User is already part of an organization",
    })
  }

  await db.transaction(async (tx) => {
    await tx.update(usersTable).set({ agencyId: invite.agencyId }).where(eq(usersTable.id, userId))

    await tx.insert(agencyUserRolesTable).values({
      userId: userId,
      agencyId: invite.agencyId,
      role: invite.role,
    })

    if (invite.bucketIds && invite.bucketIds.length > 0) {
      await tx.insert(bucketToUsersTable).values(
        invite.bucketIds.map((bucketId) => ({
          userId: userId,
          bucketId: bucketId,
        })),
      )
    }

    await tx
      .update(agencyTeamMemberInvitesTable)
      .set({
        status: "accepted",
        acceptedAt: new Date(),
        acceptedBy: userId,
      })
      .where(eq(agencyTeamMemberInvitesTable.id, invite.id))
  })

  return { success: true, agencyId: invite.agencyId }
}
