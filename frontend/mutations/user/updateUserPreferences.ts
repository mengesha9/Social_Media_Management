"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, eq, InferSelectModel } from "@squib/db"
import { userPreferences } from "@squib/db"

export async function updateUserPreferences(
  userId: string,
  preferences: Partial<InferSelectModel<typeof userPreferences>>
) {
  try {
    const { data: user, error } = await getUserInfo({ withPreferences: true })
    if (error || !user) {
      console.error("[updateUserPreferences.ts] Error fetching user", error)
      return { error: "Failed to fetch user" }
    }
    await db
      .update(userPreferences)
      .set({ ...user.preferences, ...preferences })
      .where(eq(userPreferences.userId, userId))
    return { error: null }
  } catch (error) {
    console.error(
      "[updateUserPreferences.ts] Error updating user preferences",
      error
    )
    return { error: "Failed to update user preferences" }
  }
}
