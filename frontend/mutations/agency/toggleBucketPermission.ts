"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agencyBucketsTable, and, bucketToUsersTable, db, eq, usersTable } from "@squib/db"

export async function toggleBucketPermission(
  bucketId: string,
  targetUserId: string,
  checked: boolean,
) {
  try {
    const { data: user, error } = await getUserInfo({ withOrganization: true })
    const targetUser = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, targetUserId),
    })
    const bucket = await db.query.agencyBucketsTable.findFirst({
      where: eq(agencyBucketsTable.id, bucketId),
      with: { users: true },
    })
    if (error || !user || !bucket || !targetUser) {
      console.error(error)
      return { error: "Unauthorized" }
    }
    if (!user.agencyId || !targetUser.agencyId || targetUser.agencyId !== user.agencyId) {
      console.error("User is not a member of the organization")
      return { error: "User is not a member of the organization" }
    }

    if (checked) {
      await db.insert(bucketToUsersTable).values({ userId: targetUserId, bucketId })
    } else {
      await db
        .delete(bucketToUsersTable)
        .where(
          and(
            eq(bucketToUsersTable.userId, targetUserId),
            eq(bucketToUsersTable.bucketId, bucketId),
          ),
        )
    }
    return { error: null }
  } catch (error) {
    console.error(error)
    return { error: "Failed to toggle bucket permission" }
  }
}
