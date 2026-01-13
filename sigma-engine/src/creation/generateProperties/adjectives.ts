import callLLM from "@squib/llm"
import z from "zod"
import { CharacterFileData, GenerationError } from "../client"

const adjectivesResponseSchema = z.array(z.string())

export default async function generateAdjectives(data: CharacterFileData) {
  const promptData = {
    name: data.onboarding.name,
    personalityTraits: {
      humor: data.onboarding.humorScale,
      sarcasm: data.onboarding.sarcasmScale,
      imagination: data.onboarding.imaginationScale,
      optimism: data.onboarding.optimismScale,
      empathy: data.onboarding.empathyScale,
      humility: data.onboarding.humilityScale,
    },
    professionalContext: null as string | null,
    writingSamples: [] as string[],
    additionalInfo: data.onboarding.additionalVoiceInfo,
  }

  // Get professional context
  if (data.linkedinProfile) {
    promptData.professionalContext = `${data.linkedinProfile.position} with experience in ${data.linkedinProfile.experience
      ?.slice(0, 2)
      .map((exp) => exp.company)
      .join(", ")}`
  } else if (data.onboarding.shortDescription) {
    promptData.professionalContext = data.onboarding.shortDescription
  }

  // Collect writing samples from both platforms
  const twitterSamples =
    data.twitterData
      ?.flatMap((result) => result.tweets.map((tweet) => tweet.fullText))
      .slice(0, 10) || []

  const linkedinSamples =
    data.linkedinTimeline
      ?.filter((post) => post.post_text)
      .slice(0, 10)
      .map((post) => post.post_text || "") || []

  promptData.writingSamples = [...twitterSamples, ...linkedinSamples]

  const prompt = `Generate personality adjectives that accurately describe ${promptData.name}'s character and communication style. These adjectives will be used to maintain consistency in their AI persona.

Personality traits (scale 0-100):
- Humor: ${promptData.personalityTraits.humor}/100 ${promptData.personalityTraits.humor > 70 ? "(High)" : promptData.personalityTraits.humor > 30 ? "(Moderate)" : "(Low)"}
- Sarcasm: ${promptData.personalityTraits.sarcasm}/100 ${promptData.personalityTraits.sarcasm > 70 ? "(High)" : promptData.personalityTraits.sarcasm > 30 ? "(Moderate)" : "(Low)"}
- Imagination: ${promptData.personalityTraits.imagination}/100 ${promptData.personalityTraits.imagination > 70 ? "(High)" : promptData.personalityTraits.imagination > 30 ? "(Moderate)" : "(Low)"}
- Optimism: ${promptData.personalityTraits.optimism}/100 ${promptData.personalityTraits.optimism > 70 ? "(High)" : promptData.personalityTraits.optimism > 30 ? "(Moderate)" : "(Low)"}
- Empathy: ${promptData.personalityTraits.empathy}/100 ${promptData.personalityTraits.empathy > 70 ? "(High)" : promptData.personalityTraits.empathy > 30 ? "(Moderate)" : "(Low)"}
- Humility: ${promptData.personalityTraits.humility}/100 ${promptData.personalityTraits.humility > 70 ? "(High)" : promptData.personalityTraits.humility > 30 ? "(Moderate)" : "(Low)"}

${promptData.professionalContext ? `Professional context: ${promptData.professionalContext}` : ""}
${promptData.additionalInfo ? `Additional personality notes: ${promptData.additionalInfo}` : ""}

${
  promptData.writingSamples.length > 0
    ? `Writing samples showing their communication style:
${promptData.writingSamples.join("\n\n")}`
    : ""
}

Generate 10-15 adjectives that:
- Reflect their personality trait scores
- Capture their professional demeanor
- Describe their communication style
- Are specific and meaningful (not generic)
- Can be used to guide AI responses

Good examples:
- "analytical" (for someone who breaks down complex topics)
- "approachable" (for someone with high empathy and humility)
- "innovative" (for someone with high imagination)
- "pragmatic" (for someone focused on practical solutions)

Avoid overly generic adjectives like "nice", "good", "smart" unless they truly capture something specific.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  const response = await callLLM<string[]>(prompt, {
    apiKey: process.env.CEREBRAS_API_KEY!,
    provider: "cerebras",
    maxTokens: 2000,
    zodSchema: adjectivesResponseSchema,
  })

  if (!response || response.length === 0) {
    throw new GenerationError("adjectives")
  }

  return response
}
