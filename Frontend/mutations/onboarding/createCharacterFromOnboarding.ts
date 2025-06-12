"use server"

import { AGENT_NEW_SCRAPE_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"

export async function createCharacterFromOnboarding() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    console.error("User not found in createCharacterFromOnboarding")
    return { error: "User not found" }
  }

  // Check if user has completed all necessary onboarding steps
  if (
    !user.onboardingProcess?.credentials.twitterUsername ||
    !user.business?.name
  ) {
    console.error("Missing required onboarding data")
    return { error: "Please complete all onboarding steps first" }
  }

  try {
    // Call the enigma/create endpoint to start character creation
    const response = await fetchWithAuthServer(AGENT_NEW_SCRAPE_URL, {
      method: "POST",
      body: JSON.stringify({
        username: user.onboardingProcess.credentials.twitterUsername,
        name: user.business.name,
        websites: user.business.website ? [user.business.website] : [],
        userId: user.id,
      }),
    })

    if (!response.ok) {
      console.error("Failed to create character:", response.statusText)
      return { error: "Failed to start character creation" }
    }

    const data = await response.json()

    // Check if the response indicates success
    if (!data.success) {
      console.error("Character creation failed:", data.error || "Unknown error")
      return { error: data.error || "Failed to start character creation" }
    }

    // The endpoint now returns immediately with success
    // The actual character creation happens in the background
    console.log("Character creation started successfully")
    return { success: true }
  } catch (error) {
    console.error("Error in createCharacterFromOnboarding:", error)
    return { error: "Failed to start character creation" }
  }
}
