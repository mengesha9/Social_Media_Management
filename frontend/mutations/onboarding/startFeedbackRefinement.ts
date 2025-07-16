"use server"

import { AGENT_START_FEEDBACK_REFINEMENT_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { fullFeedbackSchema } from "@/schemas/onboarding/feedback-schemas"
import { charactersTable, db, eq, onboardingTable, agentsTable, and } from "@squib/db"
import z from "zod"

export default async function startFeedbackRefinement(data: z.infer<typeof fullFeedbackSchema>) {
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

    if (!user.onboarding) {
      console.error("No onboarding found")
      return { error: "No onboarding found" }
    }

    if (user.onboarding.generationStatus === "refining") {
      console.error("Already refining, returning true but skipping")
      return { error: null }
    }

    if (!user.onboarding.characterId) {
      console.error("No character found for onboarding")
      return { error: "No character found for onboarding" }
    }

    // Find the agent associated with this user and character
    const agent = await db.query.agentsTable.findFirst({
      where: and(
        eq(agentsTable.userId, user.id),
        eq(agentsTable.characterId, user.onboarding.characterId),
      ),
    })

    if (!agent) {
      console.error("No agent found for user and character")
      return { error: "No agent found for user and character" }
    }

    // Format the data as expected by the sigma engine
    const requestBody = {
      agentId: agent.id,
      feedbackItems: validatedData.data,
      characterId: user.onboarding.characterId,
    }

    const res = await fetchWithAuthServer(AGENT_START_FEEDBACK_REFINEMENT_URL, {
      method: "POST",
      body: JSON.stringify(requestBody),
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
