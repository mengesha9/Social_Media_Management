"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, agentsTable, onboardingTable, eq, InferSelectModel } from "@squib/db"
import { researchVoiceAndToneSchema } from "@/schemas/onboarding/research-schemas"
import { z } from "zod"
import { partiallyRegenerateCharacter } from "./partiallyRegenerateCharacter"

type VoiceAndToneInput = z.infer<typeof researchVoiceAndToneSchema>

export default async function updateVoiceAndTone(
  data: VoiceAndToneInput,
  agentId: string
) {
  try {
    const { data: user, error } = await getUserInfo({ withAgents: true })
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId
    )
    if (!agent) {
      return { error: "Agent not found" }
    }

    // Validate input
    const validationResult = researchVoiceAndToneSchema.safeParse(data)
    if (!validationResult.success) {
      return { error: "Invalid data provided" }
    }

    // Update onboarding table with voice and tone information
    await db
      .update(onboardingTable)
      .set({
        phrases: validationResult.data.phrases,
        humorScale: validationResult.data.humorScale,
        sarcasmScale: validationResult.data.sarcasmScale,
        imaginationScale: validationResult.data.imaginationScale,
        optimismScale: validationResult.data.optimismScale,
        empathyScale: validationResult.data.empathyScale,
        humilityScale: validationResult.data.humilityScale,
        languageFormalityScale: validationResult.data.languageFormalityScale,
        languageConcisionScale: validationResult.data.languageConcisionScale,
        languageComplexityScale: validationResult.data.languageComplexityScale,
        languageEmojiScale: validationResult.data.languageEmojiScale,
        typicalPostLength: validationResult.data.typicalPostLength,
        typicalReplyLength: validationResult.data.typicalReplyLength,
        additionalVoiceInfo: validationResult.data.additionalVoiceInfo,
        // LinkedIn-specific fields
        communicationApproach: validationResult.data.communicationApproach,
        professionalTone: validationResult.data.professionalTone,
        contentTypes: validationResult.data.contentTypes,
        commentStyle: validationResult.data.commentStyle,
        storytellingApproach: validationResult.data.storytellingApproach,
        thoughtLeadershipStyle: validationResult.data.thoughtLeadershipStyle,
        updatedAt: new Date(),
      })
      .where(eq(onboardingTable.agentId, agentId))

    // Trigger PARTIAL character regeneration in background
    // Only regenerates affected properties (style, adjectives, system) - much faster!
    const regenResult = await partiallyRegenerateCharacter(agentId, ["voiceAndTone"])
    if (regenResult.error) {
      console.error("Failed to trigger partial regeneration:", regenResult.error)
    }

    return { error: null, regenerating: !regenResult.error }
  } catch (error) {
    console.error("Error updating voice and tone:", error)
    return { error: "Could not update voice and tone" }
  }
}
