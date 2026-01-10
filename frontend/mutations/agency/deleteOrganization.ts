"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  agencyTable,
  agencyUserRolesTable,
  bucketToUsersTable,
  db,
  eq,
  inArray,
  usersTable,
} from "@squib/db"
import { revalidatePath } from "next/cache"

export default async function deleteOrganization() {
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

    if (user.agencyRole.role !== "owner") {
      return { error: "Only the owner can delete the organization" }
    }

    await db.transaction(async (tx) => {
      // Soft delete organization
      await tx
        .update(agencyTable)
        .set({ deletedAt: new Date() })
        .where(eq(agencyTable.id, user.agencyId!))

      // Get all members
      const members = await tx.query.agencyUserRolesTable.findMany({
        where: eq(agencyUserRolesTable.agencyId, user.agencyId!),
      })

      const memberIds = members.map((m) => m.userId)

      // Remove all user roles
      await tx.delete(agencyUserRolesTable).where(eq(agencyUserRolesTable.agencyId, user.agencyId!))

      // Remove all bucket_to_users entries for these members
      if (memberIds.length > 0) {
        await tx.delete(bucketToUsersTable).where(inArray(bucketToUsersTable.userId, memberIds))
      }

      // Clear agencyId for all members
      if (memberIds.length > 0) {
        await tx.update(usersTable).set({ agencyId: null }).where(inArray(usersTable.id, memberIds))
      }
    })

    revalidatePath("/dashboard")
    return { error: null }
  } catch (err) {
    console.error("Failed to delete organization:", err)
    return { error: "Failed to delete organization" }
  }
}
