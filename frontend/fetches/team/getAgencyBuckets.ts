"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agencyBucketsTable, db, eq } from "@squib/db"

export async function getAgencyBuckets() {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      return {
        data: null,
        error: "User not found",
      }
    }

    if (!user.agencyId) {
      return {
        data: [],
        error: null,
      }
    }

    const buckets = await db.query.agencyBucketsTable.findMany({
      where: eq(agencyBucketsTable.agencyId, user.agencyId),
      columns: {
        id: true,
        name: true,
        createdAt: true,
      },
      orderBy: (buckets, { asc }) => [asc(buckets.name)],
    })

    return {
      data: buckets,
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : "Failed to fetch buckets",
    }
  }
}
