"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agencyTable, db, eq } from "@squib/db"

export default async function refreshOrganizationJoinCode() {
  const { data: user, error } = await getUserInfo({ withOrganization: true })
  if (error || !user) {
    return { error: "User not found" }
  }
  if (!user.agencyId) {
    return { error: "Organization not found" }
  }
  let joinCode = Math.floor(100000 + Math.random() * 900000).toString()
  while (true) {
    const existingJoinCode = await db.query.agencyTable.findFirst({
      where: eq(agencyTable.joinCode, joinCode),
    })
    if (existingJoinCode) {
      joinCode = Math.floor(100000 + Math.random() * 900000).toString()
    } else {
      break
    }
  }
  await db.update(agencyTable).set({ joinCode }).where(eq(agencyTable.id, user.agencyId))
  return { data: joinCode, error: null }
}
