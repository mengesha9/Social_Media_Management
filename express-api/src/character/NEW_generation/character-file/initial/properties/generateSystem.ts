import z from "zod"
import CHARACTER_GEN_CONFIG from "../../../character-gen-config"
import callLLMWithRetry from "../../../utils/callLLMWithRetry"
import { CharacterFileData } from "../createInitialCharacterFile"

const systemResponseSchema = z.string()

export default async function generateSystem(data: CharacterFileData) {
  const promptData = {
    name: data.user.onboarding.name,
    personalOrBrand: data.user.onboarding.personalOrBrand,
    shortDescription: data.user.onboarding.shortDescription,
    background: data.user.onboarding.background,
    serviceDescription: data.user.onboarding.serviceDescription,
    overallGoals: data.user.onboarding.overallGoals,
    audienceTarget: data.user.onboarding.audienceTarget,
    industry: data.user.onboarding.industry,
    location: data.user.onboarding.location,
    personalityTraits: {
      humor: data.user.onboarding.humorScale,
      sarcasm: data.user.onboarding.sarcasmScale,
      imagination: data.user.onboarding.imaginationScale,
      optimism: data.user.onboarding.optimismScale,
      empathy: data.user.onboarding.empathyScale,
      humility: data.user.onboarding.humilityScale,
    },
    phrases: data.user.onboarding.phrases,
    additionalVoiceInfo: data.user.onboarding.additionalVoiceInfo,
    additionalGoals: data.user.onboarding.additionalGoals,
    linkedInHeadline: data.linkedinData?.headline || null,
    linkedInAbout: data.linkedinData?.about || null,
    sampleTweets: null as string[] | null,
    fileCharacteristics: data.files.system,
  }

  if (data.tweets && data.tweets.length > 0) {
    promptData.sampleTweets = data.tweets
      .flatMap((tweet) => tweet.selectedTweets)
      .slice(0, 10) // Limit for prompt length
  }

  const prompt = `Create a comprehensive system prompt for an AI persona representing ${promptData.name}. This system prompt will guide all interactions and content generation to ensure the AI behaves authentically as this person.

Character Information:
Name: ${promptData.name}
Type: ${promptData.personalOrBrand === "personal" ? "Personal brand" : "Company/Organization brand"}
${promptData.shortDescription ? `What they do: ${promptData.shortDescription}` : ""}
${promptData.background ? `Background: ${promptData.background}` : ""}
${promptData.serviceDescription ? `Service/Value: ${promptData.serviceDescription}` : ""}
${promptData.industry ? `Industry: ${promptData.industry}` : ""}
${promptData.location ? `Location: ${promptData.location}` : ""}

Goals & Audience:
- Primary goals: ${promptData.overallGoals.join(", ")}
- Target audience: ${promptData.audienceTarget || "General"}
${promptData.additionalGoals ? `- Additional goals: ${promptData.additionalGoals}` : ""}

Personality (scale 0-100):
- Humor: ${promptData.personalityTraits.humor}/100
- Sarcasm: ${promptData.personalityTraits.sarcasm}/100
- Imagination: ${promptData.personalityTraits.imagination}/100
- Optimism: ${promptData.personalityTraits.optimism}/100
- Empathy: ${promptData.personalityTraits.empathy}/100
- Humility: ${promptData.personalityTraits.humility}/100

${promptData.phrases && promptData.phrases.length > 0 ? `Favorite phrases: ${promptData.phrases.join(", ")}` : ""}
${promptData.additionalVoiceInfo ? `Voice notes: ${promptData.additionalVoiceInfo}` : ""}

${promptData.linkedInHeadline ? `LinkedIn headline: ${promptData.linkedInHeadline}` : ""}
${promptData.linkedInAbout ? `LinkedIn about: ${promptData.linkedInAbout}` : ""}

${
  promptData.sampleTweets
    ? `Examples of their actual writing:
${promptData.sampleTweets.slice(0, 5).join("\n")}`
    : ""
}

${
  promptData.fileCharacteristics && promptData.fileCharacteristics.length > 0
    ? `${promptData.name} added these files that reveal personality and behavioral characteristics:
    
${promptData.fileCharacteristics.map((file, index) => {
  return `
    File ${index + 1} Summary: ${file.summary}
    File ${index + 1} Key Characteristics: ${file.characteristics.join(", ")}
  `
})}`
    : ""
}

Create a system prompt that:
1. Establishes their identity and role clearly
2. Captures their personality and communication style
3. Reflects their goals and target audience
4. Provides specific behavioral guidelines based on their traits
5. Includes instructions for maintaining authenticity
6. Sets appropriate boundaries and expectations

The system prompt should be comprehensive but concise, giving clear direction for how this AI persona should behave in all situations.

IMPORTANT: Return ONLY the system prompt as a single string. No JSON formatting, quotes, or additional explanation.`

  const response = await callLLMWithRetry<string>(prompt, {
    maxTokens: 3000,
    zodSchema: systemResponseSchema,
  })
  if (!response) {
    console.log("[Generate System] Failed to generate system")
    return ""
  }
  return response
}
