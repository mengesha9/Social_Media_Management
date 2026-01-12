"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agencyJoinRequestsTable, db, eq } from "@squib/db"

export default async function rejectJoinRequest(requestId: string) {
  try {
    const { data: user, error } = await getUserInfo({ withOrganization: true })
    if (error || !user) {
      console.error("User not found")
      return { error: "User not found" }
    }
    if (!user.agencyId) {
      console.error("User is not a member of an organization")
      return { error: "You must be a member of an organization to reject join requests" }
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

    await db.delete(agencyJoinRequestsTable).where(eq(agencyJoinRequestsTable.id, requestId))

    return { error: null }
  } catch (error) {
    console.error(error)
    return { error: "Failed to reject join request" }
  }
}
