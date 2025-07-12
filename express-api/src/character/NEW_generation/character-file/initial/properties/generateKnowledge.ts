import z from "zod"
import callLLM from "@squib/llm"
import { CharacterFileData } from "../createInitialCharacterFile"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const knowledgeResponseSchema = z.array(z.string())

export default async function generateKnowledge(data: CharacterFileData) {
  const promptData = {
    name: data.user.onboarding.name,
    industry: data.user.onboarding.industry,
    serviceDescription: data.user.onboarding.serviceDescription,
    background: data.user.onboarding.background,
    additionalReferencesInfo: data.user.onboarding.additionalReferencesInfo,
    linkedInSkills: null as string[] | null,
    linkedInExperienceDetails: null as string[] | null,
    twitterContent: null as string[] | null,
    fileKnowledge: data.files.knowledge,
  }

  if (data.linkedinData) {
    promptData.linkedInSkills = data.linkedinData.skills
      ? data.linkedinData.skills.split("|").filter(Boolean)
      : null

    promptData.linkedInExperienceDetails =
      data.linkedinData.experiences?.map(
        (exp) => `${exp.title} at ${exp.company}: ${exp.description}`,
      ) || []
  }

  if (data.tweets && data.tweets.length > 0) {
    // Get a sample of tweets to understand what they discuss
    promptData.twitterContent = data.tweets.flatMap((tweet) => tweet.selectedTweets).slice(0, 20) // Limit to prevent prompt from being too long
  }

  const prompt = `Identify specific knowledge areas and expertise that ${promptData.name} possesses. These should be concrete domains, skills, concepts, or areas of understanding that they can speak about authoritatively.

Available information:
${promptData.industry ? `Industry: ${promptData.industry}` : ""}
${promptData.serviceDescription ? `Service/Value offered: ${promptData.serviceDescription}` : ""}
${promptData.background ? `Background: ${promptData.background}` : ""}
${promptData.additionalReferencesInfo ? `Additional context: ${promptData.additionalReferencesInfo}` : ""}

${promptData.linkedInSkills ? `LinkedIn Skills: ${promptData.linkedInSkills.join(", ")}` : ""}

${
  promptData.linkedInExperienceDetails
    ? `Professional Experience Details:
${promptData.linkedInExperienceDetails.join("\n")}`
    : ""
}

${
  promptData.twitterContent
    ? `Sample of their content/discussions:
${promptData.twitterContent.join("\n")}`
    : ""
}

${
  promptData.fileKnowledge && promptData.fileKnowledge.length > 0
    ? `${promptData.name} added these files that contain knowledge-related information:
    
${promptData.fileKnowledge.map((file, index) => {
  return `
    File ${index + 1} Summary: ${file.summary}
    File ${index + 1} Knowledge Areas: ${file.knowledge.join(", ")}
  `
})}`
    : ""
}

Generate 10-15 specific knowledge areas they would have expertise in. These should be concrete enough to be useful for generating informed content. Include both technical skills and domain knowledge.

Examples of good knowledge statements:
- "React.js component architecture and state management"
- "Early-stage startup fundraising strategies"
- "B2B SaaS customer onboarding best practices"
- "Machine learning model deployment in production"
- "Content marketing for technical audiences"

IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["knowledge area 1", "knowledge area 2", "knowledge area 3"]`

  const response = await callLLM<string[]>(prompt, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 3000,
    zodSchema: knowledgeResponseSchema,
  })
  if (!response || response.length === 0) {
    console.log("[Generate Knowledge] Failed to generate knowledge")
    return []
  }
  return response
}
