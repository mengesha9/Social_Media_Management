"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { unscrambleJoinCode } from "@/utils/joinCodes"
import { agencyJoinRequestsTable, agencyTable, and, db, eq } from "@squib/db"

export default async function requestWithOrganizationJoinCode(joinCode: string) {
  try {
    const { data: user, error } = await getUserInfo({ withOrganization: true })
    if (error || !user) {
      return { error: "User not found" }
    }
    if (user.agencyId) {
      return { error: "You are already a member of an organization" }
    }

    const unscrambledCode = unscrambleJoinCode(joinCode)
    const [existingOrganization, existingJoinRequest] = await Promise.all([
      db.query.agencyTable.findFirst({
        where: eq(agencyTable.joinCode, unscrambledCode),
      }),
      db.query.agencyJoinRequestsTable.findFirst({
        where: and(eq(agencyJoinRequestsTable.userId, user.id)),
      }),
    ])
    if (existingJoinRequest) {
      return {
        error: "You have already requested to join this organization. Please wait for approval.",
      }
    }
    if (!existingOrganization) {
      return { error: "Invalid join code or organization" }
    }
    await db.insert(agencyJoinRequestsTable).values({
      userId: user.id,
      agencyId: existingOrganization.id,
    })

    return { error: null }
  } catch (error) {
    return { error: "Failed to join organization" }
  }
}
