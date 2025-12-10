"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, eq, usersTable } from "@squib/db"

export default async function removeOrganizationMember(userId: string) {
  try {
    const [{ data: user, error }, targetUser] = await Promise.all([
      getUserInfo({ withOrganization: true }),
      db.query.usersTable.findFirst({
        where: eq(usersTable.id, userId),
      }),
    ])
    if (error || !user || !targetUser) {
      return { error: "User not found" }
    }
    if (!user.agencyId || !targetUser.agencyId) {
      return { error: "User is not a member of an organization" }
    }
    if (targetUser.agencyId !== user.agencyId) {
      return { error: "User is not a member of the organization" }
    }

    await db.update(usersTable).set({ agencyId: null }).where(eq(usersTable.id, userId))
    return { error: null }
  } catch (error) {
    return { error: "Failed to remove organization member" }
  }
}
