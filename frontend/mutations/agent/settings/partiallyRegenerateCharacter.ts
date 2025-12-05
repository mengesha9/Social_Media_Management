"use server"

import { UPDATE_CHARACTER_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { db, eq, InferSelectModel, onboardingTable } from "@squib/db"

/**
 * Partial Character Regeneration Types
 *
 * Maps settings panels to the specific onboarding fields they affect
 */
export type PartialUpdateField = "basicInformation" | "goals" | "voiceAndTone" | "knowledge"

/**
 * Triggers PARTIAL character regeneration after settings updates
 *
 * Unlike full regeneration (2-5 min), this only regenerates affected character properties (10-30 sec)
 *
 * How this works:
 * 1. Finds the onboarding record for this agent
 * 2. Checks if generation is already running (prevents duplicate generations)
 * 3. Sets status to "running" so UI knows regeneration is happening
 * 4. Calls backend with list of changed fields
 * 5. Backend only regenerates affected properties (no re-scraping!)
 *
 * Field Mapping:
 * - basicInformation → bio, lore, topics, system
 * - goals → topics, system
 * - voiceAndTone → style, adjectives, system
 * - knowledge → knowledge, system
 */
export async function partiallyRegenerateCharacter(
  agentId: string,
  changedFields: PartialUpdateField[],
) {
  try {
    console.log("[PARTIAL_REGEN] Starting partial regeneration for agent:", agentId)
    console.log("[PARTIAL_REGEN] Changed fields:", changedFields)

    const { data: user, error: userError } = await getUserInfo({ withOnboarding: true })
    if (userError || !user) {
      console.error("[PARTIAL_REGEN] User not found:", userError)
      return { error: "User not found" }
    }

    // Find the onboarding record for this agent
    const onboarding = user.onboarding.find(
      (o: InferSelectModel<typeof onboardingTable>) => o.agentId === agentId,
    )

    if (!onboarding) {
      console.error("[PARTIAL_REGEN] Onboarding data not found for agent:", agentId)
      return { error: "Onboarding data not found for this agent" }
    }

    console.log(
      "[PARTIAL_REGEN] Found onboarding record:",
      onboarding.id,
      "Current status:",
      onboarding.generationStatus,
    )

    // Check if generation is already running
    if (onboarding.generationStatus === "running") {
      console.warn("[PARTIAL_REGEN] Regeneration already in progress for agent:", agentId)
      return { error: "Character regeneration already in progress" }
    }

    // Update status to "running" so the UI can show progress
    console.log("[PARTIAL_REGEN] Setting status to 'running' in database")
    await db
      .update(onboardingTable)
      .set({
        generationStatus: "running",
        generationStartedAt: new Date(),
      })
      .where(eq(onboardingTable.id, onboarding.id))

    // Trigger PARTIAL character regeneration on the backend
    // This is much faster than full regeneration - only updates changed properties
    console.log("[PARTIAL_REGEN] Calling backend endpoint:", UPDATE_CHARACTER_URL)
    console.log("[PARTIAL_REGEN] With onboardingId:", onboarding.id)
    console.log("[PARTIAL_REGEN] Changed fields:", changedFields)

    const response = await fetchWithAuthServer(UPDATE_CHARACTER_URL, {
      method: "POST",
      body: JSON.stringify({
        onboardingId: onboarding.id,
        changedFields,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      console.error("[PARTIAL_REGEN] Backend returned error:", response.status, error)
      // Reset status if failed
      await db
        .update(onboardingTable)
        .set({
          generationStatus: "failed",
        })
        .where(eq(onboardingTable.id, onboarding.id))
      return { error: error.error || "Failed to start character regeneration" }
    }

    console.log("[PARTIAL_REGEN] ✅ Partial character regeneration started successfully!")
    return { error: null, success: true }
  } catch (error) {
    console.error("[PARTIAL_REGEN] ❌ Exception during partial regeneration:", error)
    return { error: "Failed to regenerate character" }
  }
}
