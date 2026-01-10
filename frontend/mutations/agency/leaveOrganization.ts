"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  agencyTable,
  agencyUserRolesTable,
  and,
  bucketToUsersTable,
  db,
  eq,
  usersTable,
} from "@squib/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"

const leaveOrganizationSchema = z.object({
  newOwnerId: z.string().uuid().optional(),
})

export default async function leaveOrganization(
  values: z.infer<typeof leaveOrganizationSchema> = {},
) {
  try {
    const { data: user, error } = await getUserInfo({
      withOrganization: true,
      withAgencyRole: true,
    })

    if (error || !user) {
      return { error: "User not found" }
    }

    if (!user.agencyId || !user.agencyRole) {
      return { error: "User is not part of an organization" }
    }

    const isOwner = user.agencyRole.role === "owner"

    // Count members in the organization
    const members = await db.query.agencyUserRolesTable.findMany({
      where: eq(agencyUserRolesTable.agencyId, user.agencyId),
    })
    const memberCount = members.length

    // Scenario 1: Owner and only member - soft delete org
    if (isOwner && memberCount === 1) {
      await db.transaction(async (tx) => {
        // Soft delete the organization
        await tx
          .update(agencyTable)
          .set({ deletedAt: new Date() })
          .where(eq(agencyTable.id, user.agencyId!))

        // Remove user's role
        await tx.delete(agencyUserRolesTable).where(eq(agencyUserRolesTable.userId, user.id))

        // Remove bucket_to_users entries
        await tx.delete(bucketToUsersTable).where(eq(bucketToUsersTable.userId, user.id))

        // Clear user's agencyId
        await tx.update(usersTable).set({ agencyId: null }).where(eq(usersTable.id, user.id))
      })

      revalidatePath("/dashboard")
      return { error: null, orgDeleted: true }
    }

    // Scenario 2: Owner with multiple members - must transfer ownership
    if (isOwner && memberCount > 1) {
      if (!values.newOwnerId) {
        return { error: "Must select a new owner before leaving" }
      }

      // Verify new owner is in same org
      const newOwnerRole = await db.query.agencyUserRolesTable.findFirst({
        where: and(
          eq(agencyUserRolesTable.userId, values.newOwnerId),
          eq(agencyUserRolesTable.agencyId, user.agencyId),
        ),
      })

      if (!newOwnerRole) {
        return { error: "Selected user is not a member of this organization" }
      }

      await db.transaction(async (tx) => {
        // Transfer ownership
        await tx
          .update(agencyUserRolesTable)
          .set({ role: "owner" })
          .where(eq(agencyUserRolesTable.id, newOwnerRole.id))

        // Remove leaving user's role
        await tx.delete(agencyUserRolesTable).where(eq(agencyUserRolesTable.userId, user.id))

        // Remove bucket_to_users entries
        await tx.delete(bucketToUsersTable).where(eq(bucketToUsersTable.userId, user.id))

        // Clear user's agencyId
        await tx.update(usersTable).set({ agencyId: null }).where(eq(usersTable.id, user.id))
      })

      revalidatePath("/dashboard")
      return { error: null, orgDeleted: false, newOwnerId: values.newOwnerId }
    }

    // Scenario 3: Non-owner - simply leave
    await db.transaction(async (tx) => {
      // Remove user's role
      await tx.delete(agencyUserRolesTable).where(eq(agencyUserRolesTable.userId, user.id))

      // Remove bucket_to_users entries
      await tx.delete(bucketToUsersTable).where(eq(bucketToUsersTable.userId, user.id))

      // Clear user's agencyId
      await tx.update(usersTable).set({ agencyId: null }).where(eq(usersTable.id, user.id))
    })

    revalidatePath("/dashboard")
    return { error: null, orgDeleted: false }
  } catch (err) {
    console.error("Failed to leave organization:", err)
    return { error: "Failed to leave organization" }
  }
}
