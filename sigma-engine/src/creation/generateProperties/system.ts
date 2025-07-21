import z from "zod"
import callLLM from "@squib/llm"
import { CharacterFileData, GenerationError } from "../client"

const systemResponseSchema = z.string()

// Helper to check if this is primarily LinkedIn-focused
function isLinkedInFocused(data: CharacterFileData): boolean {
  return !!(
    data.onboarding.linkedinUrl ||
    data.linkedinProfile ||
    data.linkedinTimeline ||
    (!data.onboarding.mainTwitterAccount && !data.onboarding.otherTwitterAccounts?.length)
  )
}

export default async function generateSystem(data: CharacterFileData) {
  const promptData = {
    name: data.onboarding.name,
    personalOrBrand: data.onboarding.personalOrBrand,
    shortDescription: data.onboarding.shortDescription,
    background: data.onboarding.background,
    serviceDescription: data.onboarding.serviceDescription,
    personalityTraits: {
      humor: data.onboarding.humorScale,
      sarcasm: data.onboarding.sarcasmScale,
      imagination: data.onboarding.imaginationScale,
      optimism: data.onboarding.optimismScale,
      empathy: data.onboarding.empathyScale,
      humility: data.onboarding.humilityScale,
    },
    additionalVoiceInfo: data.onboarding.additionalVoiceInfo,
    professionalTitle: null as string | null,
    expertise: [] as string[],
  }

  // Get professional context from LinkedIn
  if (data.linkedinProfile) {
    promptData.professionalTitle = data.linkedinProfile.position
    promptData.expertise = data.linkedinProfile.experience
      ?.slice(0, 3)
      .map((exp) => `${exp.title} at ${exp.company}`) || []
  }

  const isLinkedIn = isLinkedInFocused(data)
  const platform = isLinkedIn ? "LinkedIn" : "Twitter"

  const prompt = `Create a comprehensive system prompt for ${promptData.name}'s AI persona. This prompt will guide all AI interactions to maintain consistency with their identity and communication style.

Character Information:
- Name: ${promptData.name}
- Type: ${promptData.personalOrBrand === "personal" ? "Personal brand" : "Company/Organization"}
- Primary platform: ${platform}
${promptData.professionalTitle ? `- Professional title: ${promptData.professionalTitle}` : ""}
${promptData.shortDescription ? `- What they do: ${promptData.shortDescription}` : ""}
${promptData.background ? `- Background: ${promptData.background}` : ""}
${promptData.serviceDescription ? `- Services offered: ${promptData.serviceDescription}` : ""}

Personality Profile:
- Humor: ${promptData.personalityTraits.humor}/100
- Sarcasm: ${promptData.personalityTraits.sarcasm}/100
- Imagination: ${promptData.personalityTraits.imagination}/100
- Optimism: ${promptData.personalityTraits.optimism}/100
- Empathy: ${promptData.personalityTraits.empathy}/100
- Humility: ${promptData.personalityTraits.humility}/100

${promptData.additionalVoiceInfo ? `Voice notes: ${promptData.additionalVoiceInfo}` : ""}

${
  promptData.expertise.length > 0
    ? `Areas of expertise:
${promptData.expertise.join("\n")}`
    : ""
}

Generate a system prompt that:
1. Establishes their identity and role
2. Defines their communication style based on personality traits
3. Sets boundaries for what they do and don't discuss
4. Provides guidance on tone and approach
5. Includes platform-specific instructions (${platform})
${isLinkedIn ? "6. Emphasizes professional tone without hashtags or emojis" : ""}

The system prompt should be written in second person ("You are...") and be comprehensive enough to guide consistent responses across all interactions.

Example structure:
"You are [name], a [role/description]. You communicate with [style based on traits]. Your expertise includes [areas]. When interacting, you [behavioral guidelines]. You maintain [tone/approach]. [Platform-specific instructions]."

Make it detailed but clear, focusing on actionable guidance.

IMPORTANT: Return only the system prompt text. Do not include any XML tags, explanations, or additional text.`

  const response = await callLLM<string>(prompt, {
    apiKey: process.env.ANTHROPIC_API_KEY!,
    maxTokens: 2000,
    zodSchema: systemResponseSchema,
  })

  if (!response || response.trim().length === 0) {
    throw new GenerationError("system prompt")
  }

  return response
}