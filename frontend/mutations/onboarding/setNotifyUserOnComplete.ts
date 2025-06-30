"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { eq, db, onboardingTable } from "@squib/db"

export default async function setNotifyUserOnComplete(onboardingId: string) {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
      console.error("Error getting user info in setNotifyUserOnComplete")
      return { success: false }
    }

    await db
      .update(onboardingTable)
      .set({
        notifyUserOnComplete: true,
      })
      .where(eq(onboardingTable.id, onboardingId))
    return { success: true }
  } catch (error) {
    console.error("Error setting notify user on complete", error)
    return { success: false }
  }
}
