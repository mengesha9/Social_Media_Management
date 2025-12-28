import {
  agencyBucketsTable,
  agencyTeamMemberInvitesTable,
  agencyUserRolesTable,
  and,
  bucketToUsersTable,
  db,
  eq,
  inArray,
  usersTable,
} from "@squib/db"
import { TRPCError } from "@trpc/server"
import crypto from "crypto"

export async function validateTeamAccess(userId: string) {
  const userRole = await db.query.agencyUserRolesTable.findFirst({
    where: eq(agencyUserRolesTable.userId, userId),
  })

  if (!userRole) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "User is not part of an organization",
    })
  }

  const role = userRole.role
  if (role !== "owner" && role !== "admin") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have permission to manage team members",
    })
  }

  return {
    agencyId: userRole.agencyId,
    role: userRole.role,
  }
}

export async function checkEmailExists(email: string): Promise<boolean> {
  const normalizedEmail = email.toLowerCase().trim()
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.email, normalizedEmail),
  })
  return !!user
}

export async function createTeamInviteUtil(
  userId: string,
  email: string,
  role: "admin" | "member" | "viewer",
  bucketIds?: string[],
) {
  const { agencyId } = await validateTeamAccess(userId)

  const emailExists = await checkEmailExists(email)
  if (emailExists) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Email already has an account",
    })
  }

  if (bucketIds && bucketIds.length > 0) {
    const buckets = await db.query.agencyBucketsTable.findMany({
      where: inArray(agencyBucketsTable.id, bucketIds),
    })

    const invalidBuckets = bucketIds.filter(
      (bucketId) => !buckets.some((b) => b.id === bucketId && b.agencyId === agencyId),
    )

    if (invalidBuckets.length > 0) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "One or more buckets do not belong to your organization",
      })
    }
  }

  const token = crypto.randomBytes(32).toString("base64url")
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 14)

  const [invite] = await db
    .insert(agencyTeamMemberInvitesTable)
    .values({
      agencyId: agencyId,
      email: email.toLowerCase().trim(),
      role: role,
      token: token,
      expiresAt: expiresAt,
      createdBy: userId,
      bucketIds: bucketIds || [],
    })
    .returning()

  return {
    invite,
    bucketIds: bucketIds || [],
  }
}

export async function listTeamInvitesUtil(userId: string) {
  const { agencyId } = await validateTeamAccess(userId)

  const invites = await db.query.agencyTeamMemberInvitesTable.findMany({
    where: and(
      eq(agencyTeamMemberInvitesTable.agencyId, agencyId),
      eq(agencyTeamMemberInvitesTable.status, "pending"),
    ),
    orderBy: (invites, { desc }) => [desc(invites.createdAt)],
    with: {
      createdByUser: true,
      acceptedByUser: true,
    },
  })

  return invites
}

export async function listTeamMembersUtil(userId: string) {
  const { agencyId } = await validateTeamAccess(userId)

  const userRoles = await db.query.agencyUserRolesTable.findMany({
    where: eq(agencyUserRolesTable.agencyId, agencyId),
  })

  const userIds = userRoles.map((ur) => ur.userId)

  const users =
    userIds.length > 0
      ? await db.query.usersTable.findMany({
          where: inArray(usersTable.id, userIds),
          columns: {
            id: true,
            email: true,
            fullName: true,
            createdAt: true,
          },
        })
      : []

  const userMap = new Map(users.map((user) => [user.id, user]))

  const bucketAssignments =
    userIds.length > 0
      ? await db.query.bucketToUsersTable.findMany({
          where: inArray(bucketToUsersTable.userId, userIds),
          with: {
            bucket: {
              columns: {
                id: true,
                name: true,
              },
            },
          },
        })
      : []

  const bucketMap = new Map<string, Array<{ id: string; name: string }>>()
  for (const assignment of bucketAssignments) {
    if (!bucketMap.has(assignment.userId)) {
      bucketMap.set(assignment.userId, [])
    }
    bucketMap.get(assignment.userId)!.push({
      id: assignment.bucket.id,
      name: assignment.bucket.name,
    })
  }

  return userRoles
    .map((userRole) => {
      const user = userMap.get(userRole.userId)
      if (!user) return null

      return {
        userId: userRole.userId,
        role: userRole.role,
        email: user.email,
        fullName: user.fullName,
        createdAt: user.createdAt,
        buckets: bucketMap.get(userRole.userId) || [],
      }
    })
    .filter((member): member is NonNullable<typeof member> => member !== null)
}

export async function updateTeamMemberRoleUtil(
  userId: string,
  targetUserId: string,
  role: "admin" | "member" | "viewer",
) {
  const { agencyId } = await validateTeamAccess(userId)

  const targetUserRole = await db.query.agencyUserRolesTable.findFirst({
    where: eq(agencyUserRolesTable.userId, targetUserId),
  })

  if (!targetUserRole || targetUserRole.agencyId !== agencyId) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Team member not found",
    })
  }

  if (targetUserRole.role === "owner") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Cannot change owner role",
    })
  }

  const [updated] = await db
    .update(agencyUserRolesTable)
    .set({ role: role })
    .where(eq(agencyUserRolesTable.id, targetUserRole.id))
    .returning()

  return updated
}

export async function updateTeamMemberBucketsUtil(
  userId: string,
  targetUserId: string,
  bucketIds: string[],
) {
  const { agencyId } = await validateTeamAccess(userId)

  const targetUserRole = await db.query.agencyUserRolesTable.findFirst({
    where: eq(agencyUserRolesTable.userId, targetUserId),
  })

  if (!targetUserRole || targetUserRole.agencyId !== agencyId) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Team member not found",
    })
  }

  if (targetUserRole.role === "owner") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Owner automatically has access to all buckets",
    })
  }

  if (bucketIds.length > 0) {
    const buckets = await db.query.agencyBucketsTable.findMany({
      where: inArray(agencyBucketsTable.id, bucketIds),
    })

    const invalidBuckets = bucketIds.filter(
      (bucketId) => !buckets.some((b) => b.id === bucketId && b.agencyId === agencyId),
    )

    if (invalidBuckets.length > 0) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "One or more buckets do not belong to your organization",
      })
    }
  }

  await db.delete(bucketToUsersTable).where(eq(bucketToUsersTable.userId, targetUserId))

  if (bucketIds.length > 0) {
    await db.insert(bucketToUsersTable).values(
      bucketIds.map((bucketId) => ({
        userId: targetUserId,
        bucketId: bucketId,
      })),
    )
  }

  return { success: true }
}

export async function removeTeamMemberUtil(userId: string, targetUserId: string) {
  const { agencyId } = await validateTeamAccess(userId)

  const targetUserRole = await db.query.agencyUserRolesTable.findFirst({
    where: eq(agencyUserRolesTable.userId, targetUserId),
  })

  if (!targetUserRole || targetUserRole.agencyId !== agencyId) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Team member not found",
    })
  }

  if (targetUserRole.role === "owner") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Cannot remove owner",
    })
  }

  await db.delete(agencyUserRolesTable).where(eq(agencyUserRolesTable.id, targetUserRole.id))

  await db.delete(bucketToUsersTable).where(eq(bucketToUsersTable.userId, targetUserId))

  await db.update(usersTable).set({ agencyId: null }).where(eq(usersTable.id, targetUserId))

  return { success: true }
}

export async function resendTeamInviteUtil(userId: string, inviteId: string) {
  const { agencyId } = await validateTeamAccess(userId)

  const invite = await db.query.agencyTeamMemberInvitesTable.findFirst({
    where: eq(agencyTeamMemberInvitesTable.id, inviteId),
  })

  if (!invite) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Invite not found",
    })
  }

  if (invite.agencyId !== agencyId) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have permission to resend this invite",
    })
  }

  if (invite.status !== "pending") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Can only resend pending invites",
    })
  }

  const newToken = crypto.randomBytes(32).toString("base64url")
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + 14)

  const [updatedInvite] = await db
    .update(agencyTeamMemberInvitesTable)
    .set({
      token: newToken,
      expiresAt: expiresAt,
    })
    .where(eq(agencyTeamMemberInvitesTable.id, inviteId))
    .returning()

  return updatedInvite
}

export async function cancelTeamInviteUtil(userId: string, inviteId: string) {
  const { agencyId } = await validateTeamAccess(userId)

  const invite = await db.query.agencyTeamMemberInvitesTable.findFirst({
    where: eq(agencyTeamMemberInvitesTable.id, inviteId),
  })

  if (!invite) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Invite not found",
    })
  }

  if (invite.agencyId !== agencyId) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have permission to cancel this invite",
    })
  }

  if (invite.status === "accepted") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Cannot cancel an accepted invite",
    })
  }

  await db.delete(agencyTeamMemberInvitesTable).where(eq(agencyTeamMemberInvitesTable.id, inviteId))

  return { success: true }
}
