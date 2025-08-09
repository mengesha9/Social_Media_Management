"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { onboardingTable, eq, db, InferSelectModel } from "@squib/db"

export async function resetOnboarding(agentId: string) {
  try {
    const { data, error } = await getUserInfo({ withOnboarding: true })
    if (error || !data || !data.onboarding || data.onboarding.length === 0) {
      throw new Error("User not found")
    }

    // Find the specific onboarding record tied to this agent
    const onboardingRecord = data.onboarding.find((onboarding: InferSelectModel<typeof onboardingTable>) => onboarding.agentId === agentId)
    if (!onboardingRecord) {
      throw new Error("Onboarding record not found for this agent")
    }

    await db
      .update(onboardingTable)
      .set({
        generationStatus: "pending",
        generationStepData: [],
        generationStartedAt: null,
        generationCompletedAt: null,
        characterId: null,
      })
      .where(eq(onboardingTable.id, onboardingRecord.id))

    return { error: null }
  } catch (error) {
    console.error(`[resetOnboarding.ts] Error:`, error)
    return { error: "Failed to reset onboarding" }
  }
}
