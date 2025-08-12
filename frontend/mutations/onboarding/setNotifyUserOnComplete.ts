"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { eq, db, onboardingTable } from "@squib/db"

export default async function setNotifyUserOnComplete(onboardingId: string) {
  try {
    const { data, error } = await getUserInfo()
    if (error || !data) {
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
    return { success: false }
  }
}
