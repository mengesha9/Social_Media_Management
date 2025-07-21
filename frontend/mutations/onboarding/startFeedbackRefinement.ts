"use server"

import {
  AGENT_START_FEEDBACK_REFINEMENT_URL,
} from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { fullFeedbackSchema } from "@/schemas/onboarding/feedback-schemas"
import {
  db,
  eq,
  onboardingTable,
} from "@squib/db"
import z from "zod"

export default async function startFeedbackRefinement(
  data: z.infer<typeof fullFeedbackSchema>,
  agentId?: string,
) {
  try {
    const { data: user, error } = await getUserInfo({
      withOnboarding: true,
    })
    if (error || !user) {
      console.error("Failed to get user info")
      return { error: "Failed to get user info" }
    }

    const validatedData = fullFeedbackSchema.safeParse(data)
    if (!validatedData.success) {
      console.error(validatedData.error)
      return { error: "Invalid data" }
    }

    if (!user.onboarding || user.onboarding.length === 0) {
      console.error("No onboarding found")
      return { error: "No onboarding found" }
    }

    // Find the onboarding record for this specific agent
    const currentOnboarding = Array.isArray(user.onboarding)
      ? agentId
        ? user.onboarding.find((o) => o.agentId === agentId)
        : user.onboarding.find((o) => o.characterId && o.generationStatus !== "completed") ||
          user.onboarding[0]
      : user.onboarding

    if (!currentOnboarding) {
      console.error("No valid onboarding record found")
      return { error: "No valid onboarding record found" }
    }

    if (currentOnboarding.generationStatus === "refining") {
      console.error("Already refining, returning true but skipping")
      return { error: null }
    }

    // Transform feedback data to the new format
    const feedbackData = validatedData.data
      .filter(item => item.isRejected !== null) // Only send items with feedback
      .map(item => ({
        rowId: item.id,
        approved: item.isRejected === false, // isRejected false means approved
        feedback: item.feedback || ""
      }))

    const res = await fetchWithAuthServer(AGENT_START_FEEDBACK_REFINEMENT_URL, {
      method: "POST",
      body: JSON.stringify({
        agentId: currentOnboarding.agentId,
        characterId: currentOnboarding.characterId,
        feedbackData: feedbackData,
      }),
    })
    if (!res.ok) {
      const errorText = await res.text()
      console.error(`Failed to tell go api to start feedback refinement: ${errorText}`)
      return { error: "Failed to start feedback refinement" }
    }

    return { success: true }
  } catch (error) {
    console.error(error)
    return { error: "Failed to start feedback refinement" }
  }
}
