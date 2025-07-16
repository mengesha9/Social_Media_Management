"use server"

import { AGENT_START_FEEDBACK_REFINEMENT_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { fullFeedbackSchema } from "@/schemas/onboarding/feedback-schemas"
import { charactersTable, db, eq, onboardingTable, RefinementProgressObject } from "@squib/db"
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

    // Initialize refinement progress object immediately so frontend sees correct structure
    const refinementProgressObject: RefinementProgressObject = {
      postsFeedback: {
        totalProgress: 0,
        errors: [],
      },
      repliesFeedback: {
        totalProgress: 0,
        errors: [],
      },
      optimization: {
        totalProgress: 0,
        errors: [],
      },
    }

    // Update database with refinement progress object and status
    await db
      .update(onboardingTable)
      .set({
        generationStatus: "refining",
        generationStepData: refinementProgressObject,
        generationStartedAt: new Date(),
      })
      .where(eq(onboardingTable.id, onboarding.id))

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
      // Reset status on failure
      await db
        .update(onboardingTable)
        .set({
          generationStatus: "completed",
        })
        .where(eq(onboardingTable.id, onboarding.id))
      return { error: "Failed to start feedback refinement" }
    }
    return { success: true }
  } catch (error) {
    console.error(error)
    return { error: "Failed to start feedback refinement" }
  }
}
