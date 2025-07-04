import z from "zod"
import CHARACTER_GEN_CONFIG from "../../../character-gen-config"
import callLLMWithRetry from "../../../utils/callLLMWithRetry"
import { CharacterFileData, GenerationError } from "../createInitialCharacterFile"
import countLLMTokens from "../../../utils/countLLMTokens"

const adjectivesResponseSchema = z.array(z.string())

export default async function generateAdjectives(data: CharacterFileData) {
  const promptData = {
    name: data.user.onboarding.name,
    tweets: null as string[] | null,
    personalityTraits: {
      humor: data.user.onboarding.humorScale,
      sarcasm: data.user.onboarding.sarcasmScale,
      imagination: data.user.onboarding.imaginationScale,
      optimism: data.user.onboarding.optimismScale,
      empathy: data.user.onboarding.empathyScale,
      humility: data.user.onboarding.humilityScale,
    },
    additionalVoiceInfo: data.user.onboarding.additionalVoiceInfo,
    overallGoals: data.user.onboarding.overallGoals,
    fileAdjectives: data.files.adjectives,
  }

  if (data.tweets && data.tweets.length > 0) {
    promptData.tweets = data.tweets
      .flatMap((tweet) => tweet.selectedTweets)
      .slice(0, 15) // Limit for prompt length
  }

  const prompt = `Generate descriptive adjectives that capture ${promptData.name}'s personality, communication style, and character traits. These adjectives will be used to maintain consistency in their AI persona.

Available data:
${
  promptData.tweets
    ? `Examples of their writing:
${promptData.tweets.join("\n")}`
    : "No writing samples available"
}

Personality traits (scale 0-100):
- Humor: ${promptData.personalityTraits.humor}/100
- Sarcasm: ${promptData.personalityTraits.sarcasm}/100
- Imagination: ${promptData.personalityTraits.imagination}/100
- Optimism: ${promptData.personalityTraits.optimism}/100
- Empathy: ${promptData.personalityTraits.empathy}/100
- Humility: ${promptData.personalityTraits.humility}/100


Goals: ${promptData.overallGoals.join(", ")}
${promptData.additionalVoiceInfo ? `Additional voice notes: ${promptData.additionalVoiceInfo}` : ""}

${
  promptData.fileAdjectives && promptData.fileAdjectives.length > 0
    ? `${promptData.name} added these files that contain personality and character descriptions:
    
${promptData.fileAdjectives.map((file, index) => {
  return `
    File ${index + 1} Summary: ${file.summary}
    File ${index + 1} Character Adjectives: ${file.adjectives.join(", ")}
  `
})}`
    : ""
}

Generate 15-20 adjectives that describe their personality, communication style, and character. Focus on:

1. **Personality adjectives**: How they come across as a person (e.g., "enthusiastic", "thoughtful", "direct")
2. **Communication style adjectives**: How they write and speak (e.g., "articulate", "conversational", "technical")
3. **Professional adjectives**: How they approach their work and goals (e.g., "strategic", "innovative", "collaborative")

Choose adjectives that:
- Reflect their personality scale settings
- Match the tone and style in their writing samples
- Align with their goals and professional approach
- Create a well-rounded character description

IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["adjective1", "adjective2", "adjective3"]`

  const response = await callLLMWithRetry<string[]>(prompt, {
    maxTokens: 3000,
    zodSchema: adjectivesResponseSchema,
  })
  if (CHARACTER_GEN_CONFIG.countTokens) {
    const tokenCount = await countLLMTokens(prompt)
    console.log(`[Token count] generating adjectives: ${tokenCount}`)
  }
  if (!response || response.length === 0) {
    throw new GenerationError("[Generate Adjectives] Failed to generate adjectives")
  }
  return response
}
