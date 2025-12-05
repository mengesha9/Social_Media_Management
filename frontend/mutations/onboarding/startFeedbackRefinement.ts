"use server"

import { AGENT_START_FEEDBACK_REFINEMENT_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { fullFeedbackSchema } from "@/schemas/onboarding/feedback-schemas"
import { db, eq, InferSelectModel, onboardingTable } from "@squib/db"
import logger from "@squib/logger"
import z from "zod"

export default async function startFeedbackRefinement(
  data: z.infer<typeof fullFeedbackSchema>,
  agentId?: string,
) {
  const stepDataObject = [
    {
      label: "Processing Feedback",
      name: "processingFeedback",
      data: [
        {
          label: "Analyzing user feedback",
          name: "analyzingFeedback",
          progress: 0.04,
        },
        {
          label: "Identifying improvement areas",
          name: "identifyingImprovements",
          progress: 0,
        },
      ],
    },
    {
      label: "Updating Persona",
      name: "updatingPersona",
      data: [
        {
          label: "Applying feedback to character",
          name: "applyingFeedback",
          progress: 0,
        },
        {
          label: "Validating changes",
          name: "validatingChanges",
          progress: 0,
        },
        {
          label: "Optimizing character consistency",
          name: "optimizingConsistency",
          progress: 0,
        },
      ],
    },
    {
      label: "Generating New Content",
      name: "generatingContent",
      data: [
        {
          label: "Creating new posts",
          name: "creatingPosts",
          progress: 0,
        },
        {
          label: "Finalizing content",
          name: "finalizingContent",
          progress: 0,
        },
      ],
    },
  ]
  try {
    const { data: user, error } = await getUserInfo({
      withOnboarding: true,
    })
    if (error || !user) {
      return { error: "Failed to get user info" }
    }

    const validatedData = fullFeedbackSchema.safeParse(data)
    if (!validatedData.success) {
      return { error: "Invalid data" }
    }

    if (!user.onboarding || user.onboarding.length === 0) {
      return { error: "No onboarding found" }
    }

    // Find the onboarding record for this specific agent
    const currentOnboarding = Array.isArray(user.onboarding)
      ? agentId
        ? user.onboarding.find(
            (o: InferSelectModel<typeof onboardingTable>) => o.agentId === agentId,
          )
        : user.onboarding.find(
            (o: InferSelectModel<typeof onboardingTable>) =>
              o.characterId && o.generationStatus !== "completed",
          ) || user.onboarding[0]
      : user.onboarding

    if (!currentOnboarding) {
      return { error: "No valid onboarding record found" }
    }

    if (currentOnboarding.generationStatus === "refining") {
      return { error: null }
    }

    await db
      .update(onboardingTable)
      .set({
        generationStatus: "refining",
        generationStepData: { ...stepDataObject },
      })
      .where(eq(onboardingTable.id, currentOnboarding.id))

    // Transform feedback data to the new format
    const feedbackData = validatedData.data.filter((item) => item.isRejected !== null) // Only send items with feedback

    const res = await fetchWithAuthServer(AGENT_START_FEEDBACK_REFINEMENT_URL, {
      method: "POST",
      body: JSON.stringify({
        client: currentOnboarding.platform,
        agentId: currentOnboarding.agentId,
        characterId: currentOnboarding.characterId,
        feedbackData: feedbackData,
      }),
    })

    if (!res.ok) {
      const errorText = await res.text()
      return { error: "Failed to start feedback refinement" }
    }

    return { success: true }
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))

    logger.error("Failed to start feedback refinement", {
      context: "startFeedbackRefinement",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      agentId: agentId || "not-provided",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })

    return { error: "Failed to start feedback refinement" }
  }
}
