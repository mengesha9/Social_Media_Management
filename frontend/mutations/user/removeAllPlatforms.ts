"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { credentialsTable, db, eq } from "@squib/db"

export async function removeAllPlatforms() {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      return { error: "User not found" }
    }
    await db.delete(credentialsTable).where(eq(credentialsTable.userId, data.id))
    return { error: null }
  } catch (error) {
    return { error: "Failed to remove all platforms" }
  }
}
