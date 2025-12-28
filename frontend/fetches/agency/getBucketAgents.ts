"use server"

import { agentsTable, db, eq } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

export async function getBucketAgents(bucketId: string) {
  try {
    const { data: user, error } = await getUserInfo({ withAgencyRole: true })
    if (error || !user) {
      return { data: null, error: "User not found" }
    }

    if (user.agencyRole?.role === "owner" || user.agencyRole?.role === "admin") {
      const bucketAgents = await db.query.agentsTable.findMany({
        where: eq(agentsTable.agencyBucketId, bucketId),
        with: {
          credentials: true,
        },
      })
      return { data: bucketAgents, error: null }
    } else {
      const userBucket = await db.query.bucketToUsersTable.findFirst({
        where: (bucketToUsers, { eq, and }) =>
          and(eq(bucketToUsers.userId, user.id), eq(bucketToUsers.bucketId, bucketId)),
      })

      if (!userBucket) {
        return { data: null, error: "Access denied" }
      }

      const bucketAgents = await db.query.agentsTable.findMany({
        where: eq(agentsTable.agencyBucketId, bucketId),
        with: {
          credentials: true,
        },
      })
      return { data: bucketAgents, error: null }
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to fetch bucket agents",
    }
  }
}
