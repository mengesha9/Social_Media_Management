"use server"

import { CREATE_NEW_CHARACTER_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { db, eq, InferSelectModel, onboardingTable } from "@squib/db"

/**
 * Triggers character regeneration after settings updates
 *
 * How this works:
 * 1. Finds the onboarding record for this agent (contains all your settings)
 * 2. Checks if generation is already running (prevents duplicate generations)
 * 3. Sets status to "running" so UI knows regeneration is happening
 * 4. Calls the backend to regenerate the character file
 *
 * The backend will:
 * - Read your updated onboarding data
 * - Re-scrape Twitter/LinkedIn if needed
 * - Generate a new character file with your new settings
 * - Update the agent to use the new character
 */
export async function regenerateCharacter(agentId: string) {
  try {
    console.log("[REGEN] Starting character regeneration for agent:", agentId)

    const { data: user, error: userError } = await getUserInfo({ withOnboarding: true })
    if (userError || !user) {
      console.error("[REGEN] User not found:", userError)
      return { error: "User not found" }
    }

    // Find the onboarding record for this agent
    const onboarding = user.onboarding.find(
      (o: InferSelectModel<typeof onboardingTable>) => o.agentId === agentId,
    )

    if (!onboarding) {
      console.error("[REGEN] Onboarding data not found for agent:", agentId)
      return { error: "Onboarding data not found for this agent" }
    }

    console.log(
      "[REGEN] Found onboarding record:",
      onboarding.id,
      "Current status:",
      onboarding.generationStatus,
    )

    // Check if generation is already running
    if (onboarding.generationStatus === "running") {
      console.warn("[REGEN] Regeneration already in progress for agent:", agentId)
      return { error: "Character regeneration already in progress" }
    }

    // Update status to "running" so the UI can show progress
    console.log("[REGEN] Setting status to 'running' in database")
    await db
      .update(onboardingTable)
      .set({
        generationStatus: "running",
        generationStartedAt: new Date(),
      })
      .where(eq(onboardingTable.id, onboarding.id))

    // Trigger character regeneration on the backend
    // This is an async process - it runs in the background
    console.log("[REGEN] Calling backend endpoint:", CREATE_NEW_CHARACTER_URL)
    console.log("[REGEN] With onboardingId:", onboarding.id)

    const response = await fetchWithAuthServer(CREATE_NEW_CHARACTER_URL, {
      method: "POST",
      body: JSON.stringify({
        onboardingId: onboarding.id,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      console.error("[REGEN] Backend returned error:", response.status, error)
      // Reset status if failed
      await db
        .update(onboardingTable)
        .set({
          generationStatus: "failed",
        })
        .where(eq(onboardingTable.id, onboarding.id))
      return { error: error.error || "Failed to start character regeneration" }
    }

    console.log("[REGEN] ✅ Character regeneration started successfully!")
    return { error: null, success: true }
  } catch (error) {
    console.error("[REGEN] ❌ Exception during regeneration:", error)
    return { error: "Failed to regenerate character" }
  }
}
