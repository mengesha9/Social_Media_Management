"use server"

import { db, onboardingProcessTable } from "@squib/db";

export const createUserProcess = async (
  userId: string
): Promise<{ error?: string; success?: boolean }> => {
  try {
    await db.insert(onboardingProcessTable).values({
      userId,
      step: 1,
      isRegistered: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    return { success: true }
  } catch (error) {
    console.error(error)
    return { success: false, error: "Failed to create user process" }
  }
}
