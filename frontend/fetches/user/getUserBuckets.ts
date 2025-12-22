"use server"

import { agencyBucketsTable, bucketToUsersTable, db, eq } from "@squib/db"
import { getUserInfo } from "./getUserInfo"

export default async function getUserBuckets() {
  const { data: user, error } = await getUserInfo({ withOrganization: true, withAgencyRole: true })
  if (!user || error) {
    return { data: null, error: "User not found" }
  }
  if (!user.agencyId || !user.organization) {
    return { data: null, error: "Organization not found" }
  }
  if (user.agencyRole?.role === "owner") {
    const buckets = await db.query.agencyBucketsTable.findMany({
      where: eq(agencyBucketsTable.agencyId, user.agencyId),
      with: {
        agents: {
          with: {
            credentials: true,
          },
        },
      },
    })
    return { data: buckets, error: null, isOrgAdmin: true }
  }
  const userBuckets = await db.query.bucketToUsersTable.findMany({
    where: eq(bucketToUsersTable.userId, user.id),
    with: {
      bucket: {
        with: {
          agents: {
            with: {
              credentials: true,
            },
          },
        },
      },
    },
  })

  const buckets = userBuckets.map((bucket) => bucket.bucket)

  return { data: buckets, error: null, isOrgAdmin: user.agencyRole?.role === "admin" }
}

export type UserBuckets = NonNullable<Awaited<ReturnType<typeof getUserBuckets>>["data"]>
