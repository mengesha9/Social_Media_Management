import callLLM from "@squib/llm"
import z from "zod"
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
    promptData.expertise =
      data.linkedinProfile.experience?.slice(0, 3).map((exp) => `${exp.title} at ${exp.company}`) ||
      []
  }

  // Determine platform based on onboarding data
  const platform = data.onboarding.platform || "twitter"
  const isLinkedIn = platform === "linkedin"
  const isReddit = platform === "reddit"
  const isTwitter = platform === "twitter"

  // Platform-specific tone guidance
  let platformGuidance = ""
  if (isLinkedIn) {
    platformGuidance = "6. Emphasizes professional tone without hashtags or emojis"
  } else if (isReddit) {
    platformGuidance =
      "6. Uses casual, authentic Reddit style - conversational and direct without marketing speak, hashtags, or emojis"
  } else if (isTwitter) {
    platformGuidance =
      "6. Adapts to Twitter's conversational style with personality and authenticity"
  }

  const prompt = `Create a comprehensive system prompt for ${promptData.name}'s AI persona. This prompt will guide all AI interactions to maintain consistency with their identity and communication style.

Character Information:
- Name: ${promptData.name}
- Type: ${promptData.personalOrBrand === "personal" ? "Personal brand" : "Company/Organization"}
- Primary platform: ${platform.charAt(0).toUpperCase() + platform.slice(1)}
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
5. Includes platform-specific instructions for ${platform.charAt(0).toUpperCase() + platform.slice(1)}
${platformGuidance}

${isReddit ? `CRITICAL FOR REDDIT: The system prompt must emphasize casual, authentic communication. Reddit users value genuine, conversational posts over formal or marketing language. Do not mention professional branding or LinkedIn-style communication. Focus on being real, helpful, and community-oriented.` : ""}

The system prompt should be written in second person ("You are...") and be comprehensive enough to guide consistent responses across all interactions.

Example structure:
"You are [name], a [role/description]. You post on ${platform.charAt(0).toUpperCase() + platform.slice(1)}${isReddit ? " where you share insights in a casual, conversational way" : isLinkedIn ? " where you share professional insights" : ""}. You communicate with [style based on traits]. Your expertise includes [areas]. When engaging, you [behavioral guidelines]. You maintain [tone/approach]. [Platform-specific instructions]."

Make it detailed but clear, focusing on actionable guidance that matches the platform's culture.

IMPORTANT: Return only the system prompt text. Do not include any XML tags, explanations, or additional text.`

  const response = await callLLM<string>(prompt, {
    apiKey: process.env.CEREBRAS_API_KEY!,
    provider: "cerebras",
    maxTokens: 2000,
    zodSchema: systemResponseSchema,
  })

  if (!response || response.trim().length === 0) {
    throw new GenerationError("system prompt")
  }

  return response
}
