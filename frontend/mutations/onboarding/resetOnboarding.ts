"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createAdminClient } from "@/lib/supabase/admin"
import { GenerationStepData, onboardingTable } from "@squib/db"
import { eq } from "@squib/db"
import { db } from "@squib/db"

export async function resetOnboarding(agentId: string) {
  try {
    const { data, error } = await getUserInfo({ withOnboarding: true })
    if (error || !data || !data.onboarding || data.onboarding.length === 0) {
      throw new Error("User not found")
    }

    // Find the specific onboarding record tied to this agent
    const onboardingRecord = data.onboarding.find((onboarding) => onboarding.agentId === agentId)
    if (!onboardingRecord) {
      throw new Error("Onboarding record not found for this agent")
    }
    const { supabase, error: supabaseError } = await createAdminClient()
    if (supabaseError || !supabase) {
      throw new Error("Failed to create supabase client")
    }

    const { error: updateUserError } = await supabase.auth.admin.updateUserById(data.id, {
      user_metadata: {
        pending_access: "1",
      },
    })
    if (updateUserError) {
      throw new Error("Failed to update user")
    }

    await db
      .update(onboardingTable)
      .set({
        generationStatus: "pending",
        generationStepData: {
          scrapingTwitter: { data: [], totalProgress: 0, isSkipping: false },
          scrapingWebsite: { data: [], totalProgress: 0, isSkipping: false },
          scrapingLinkedIn: { data: [], totalProgress: 0, isSkipping: false },
          parseFiles: { data: [], totalProgress: 0, isSkipping: false },
          generation: { data: [], totalProgress: 0, isSkipping: false },
          fineTuning: { data: [], totalProgress: 0, isSkipping: false },
        } as GenerationStepData,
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
