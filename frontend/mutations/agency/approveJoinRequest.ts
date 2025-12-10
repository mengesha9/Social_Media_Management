"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { UserInfo } from "@/types/user"
import { agencyJoinRequestsTable, db, eq, usersTable } from "@squib/db"

export default async function approveJoinRequest(requestId: string) {
  try {
    const { data: user, error } = await getUserInfo({ withOrganization: true })
    if (error || !user) {
      console.error("User not found")
      return { error: "User not found" }
    }
    if (!user.agencyId) {
      console.error("User is already a member of an organization")
      return { error: "User is already a member of an organization" }
    }
    const request = await db.query.agencyJoinRequestsTable.findFirst({
      where: eq(agencyJoinRequestsTable.id, requestId),
    })

    if (user.agencyId !== request?.agencyId) {
      console.error("User is not the member of the organization")
      return { error: "User is not the member of the organization" }
    }

    if (!request) {
      console.error("Request not found")
      return { error: "Request not found" }
    }

    const [, [updatedUser]] = await Promise.all([
      db.delete(agencyJoinRequestsTable).where(eq(agencyJoinRequestsTable.id, requestId)),
      db
        .update(usersTable)
        .set({ agencyId: request.agencyId })
        .where(eq(usersTable.id, request.userId))
        .returning(),
    ])
    return { error: null, data: updatedUser as UserInfo }
  } catch (error) {
    console.error(error)
    return { error: "Failed to approve join request" }
  }
}
