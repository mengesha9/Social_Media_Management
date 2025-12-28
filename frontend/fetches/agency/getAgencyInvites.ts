"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agencyInvitesTable, db, desc, eq } from "@squib/db"

export default async function getAgencyInvites() {
  const { data: user, error } = await getUserInfo({
    withAgencyRole: true,
    withOrganization: true,
  })

  if (!user || error) {
    return { data: null, error: "User not found" }
  }

  if (!user.agencyId) {
    return { data: null, error: "User is not part of an organization" }
  }

  const userRole = user.agencyRole?.role
  if (userRole !== "owner" && userRole !== "admin") {
    return { data: [], error: null }
  }

  const invites = await db.query.agencyInvitesTable.findMany({
    where: eq(agencyInvitesTable.agencyId, user.agencyId),
    orderBy: [desc(agencyInvitesTable.createdAt)],
    with: {
      agencyBucket: {
        columns: {
          id: true,
          name: true,
        },
        with: {
          agents: {
            columns: {
              id: true,
              name: true,
            },
          },
        },
      },
      createdByUser: true,
      acceptedByUser: true,
    },
  })

  return { data: invites, error: null }
}

// Type that includes relations from the query - properly inferred from the query result
export type AgencyInvite = NonNullable<Awaited<ReturnType<typeof getAgencyInvites>>["data"]>[number]
