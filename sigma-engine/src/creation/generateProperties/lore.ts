import callLLM from "@squib/llm"
import z from "zod"
import { CharacterFileData, GenerationError } from "../client"

const loreResponseSchema = z.array(z.string())

export default async function generateLore(data: CharacterFileData) {
  const promptData = {
    name: data.onboarding.name,
    personalOrBrand: data.onboarding.personalOrBrand,
    background: data.onboarding.background,
    shortDescription: data.onboarding.shortDescription,
    additionalInfo: data.onboarding.additionalReferencesInfo,
    twitterTweets: null as string[] | null,
    linkedinAbout: null as string | null,
    linkedinExperiences: null as string[] | null,
  }

  // Get sample tweets to understand personality
  if (data.twitterData && data.twitterData.length > 0) {
    promptData.twitterTweets = data.twitterData
      .flatMap((result) => result.tweets.map((tweet) => tweet.fullText))
      .filter((text) => text.length > 50) // Get more substantial tweets
      .sort(() => Math.random() - 0.5)
      .slice(0, 20)
  }

  // Get LinkedIn profile data
  if (data.linkedinProfile) {
    promptData.linkedinAbout = data.linkedinProfile.about
    promptData.linkedinExperiences =
      data.linkedinProfile.experience
        ?.slice(0, 3)
        ?.map((exp) => `${exp.title} at ${exp.company}: ${exp.description || "No description"}`) ||
      []
  }

  const prompt = `Create compelling lore and backstory elements for ${promptData.name}'s AI persona. These should be interesting facts, beliefs, experiences, or personality traits that make them unique and engaging.

Available information:
${promptData.personalOrBrand === "personal" ? "This is for a personal brand" : "This is for a company/organization brand"}

${promptData.shortDescription ? `What they do: ${promptData.shortDescription}` : ""}
${promptData.background ? `Background: ${promptData.background}` : ""}
${promptData.additionalInfo ? `Additional context: ${promptData.additionalInfo}` : ""}

${promptData.linkedinAbout ? `LinkedIn About section: ${promptData.linkedinAbout}` : ""}

${
  promptData.linkedinExperiences && promptData.linkedinExperiences.length > 0
    ? `Professional experiences:
${promptData.linkedinExperiences.join("\n")}`
    : ""
}

${
  promptData.twitterTweets && promptData.twitterTweets.length > 0
    ? `Sample posts showing personality and interests:
${promptData.twitterTweets.join("\n")}`
    : ""
}

Generate 5-8 lore statements that capture unique aspects of their personality, beliefs, experiences, or approach. These should be:
- Specific and memorable
- Reveal character depth
- Help differentiate them from others
- Be consistent with their professional identity
- Include both professional and personal elements where appropriate

Examples of good lore:
- "Believes strongly in the power of [specific principle]"
- "Known for [unique approach or habit]"
- "Started their journey when [pivotal moment]"
- "Has a unique perspective on [topic] because [reason]"

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  const response = await callLLM<string[]>(prompt, {
    apiKey: process.env.CEREBRAS_API_KEY!,
    provider: "cerebras",
    maxTokens: 3000,
    zodSchema: loreResponseSchema,
  })

  if (!response || response.length === 0) {
    throw new GenerationError("lore")
  }

  return response
}
