"use server"

import { AGENT_START_FEEDBACK_REFINEMENT_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { fullFeedbackSchema } from "@/schemas/onboarding/feedback-schemas"
import { charactersTable, db, eq, onboardingTable } from "@squib/db"
import z from "zod"

export default async function startFeedbackRefinement(
  data: z.infer<typeof fullFeedbackSchema>
) {
  try {
    const { data: user, error } = await getUserInfo()
    if (error || !user) {
      console.error("Failed to get user info")
      return { error: "Failed to get user info" }
    }
    const validatedData = fullFeedbackSchema.safeParse(data)
    if (!validatedData.success) {
      console.error(validatedData.error)
      return { error: "Invalid data" }
    }
    const onboarding = await db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.userId, user.id),
    })
    if (!onboarding) {
      console.error("No onboarding found")
      return { error: "No onboarding found" }
    }
    if (onboarding.generationStatus === "refining") {
      console.error("Already refining, returning true but skipping")
      return { error: null }
    }
    const res = await fetchWithAuthServer(AGENT_START_FEEDBACK_REFINEMENT_URL, {
      method: "POST",
      body: JSON.stringify({
        userId: user.id,
        formValues: validatedData.data,
      }),
    })
    if (!res.ok) {
      const errorText = await res.text()
      console.error(
        `Failed to tell go api to start feedback refinement: ${errorText}`
      )
      return { error: "Failed to start feedback refinement" }
    }
    return { success: true }
  } catch (error) {
    console.error(error)
    return { error: "Failed to start feedback refinement" }
  }
}
