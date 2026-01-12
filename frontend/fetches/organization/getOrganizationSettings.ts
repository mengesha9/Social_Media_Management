import {
  agencyBucketsTable,
  agencyJoinRequestsTable,
  agencyTable,
  db,
  eq,
  InferSelectModel,
  usersTable,
} from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

export type JoinRequestWithUser = InferSelectModel<typeof agencyJoinRequestsTable> & {
  user: InferSelectModel<typeof usersTable>
}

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
      with: {
        user: true,
      },
    }),
  ])

  return {
    data: {
      members,
      buckets,
      requests: requests as JoinRequestWithUser[],
      organization: user.organization,
    },
    error: null,
  }
}

export type OrganizationSettingsResult = {
  members: InferSelectModel<typeof usersTable>[]
  buckets: Awaited<
    ReturnType<
      typeof db.query.agencyBucketsTable.findMany<{
        with: { users: true; agents: true }
      }>
    >
  >
  requests: JoinRequestWithUser[]
  organization: InferSelectModel<typeof agencyTable> | null
}
