import { agencyBucketsTable, agencyJoinRequestsTable, db, eq, usersTable } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

export default async function getOrganizationSettings() {
  const { data: user, error } = await getUserInfo({ withOrganization: true })
  if (!user || error) {
    return { data: null, error: "User not found" }
  }
  if (!user.agencyId) {
    return { data: null, error: "Organization not found" }
  }
  const [members, buckets, requests] = await Promise.all([
    db.query.usersTable.findMany({
      where: eq(usersTable.agencyId, user.agencyId),
    }),
    db.query.agencyBucketsTable.findMany({
      where: eq(agencyBucketsTable.agencyId, user.agencyId),
      with: { users: true, agents: true },
    }),
    db.query.agencyJoinRequestsTable.findMany({
      where: eq(agencyJoinRequestsTable.agencyId, user.agencyId),
    }),
  ])

  return { data: { members, buckets, requests, organization: user.organization }, error: null }
}

export type OrganizationSettingsResult = NonNullable<
  Awaited<ReturnType<typeof getOrganizationSettings>>["data"]
>
