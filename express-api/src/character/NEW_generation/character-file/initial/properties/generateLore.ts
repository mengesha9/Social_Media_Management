import z from "zod"
import CHARACTER_GEN_CONFIG from "../../../character-gen-config"
import callLLM from "@squib/llm"
import { CharacterFileData, GenerationError } from "../createInitialCharacterFile"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const loreResponseSchema = z.array(z.string())

export default async function generateLore(data: CharacterFileData) {
  const promptData = {
    name: data.user.onboarding.name,
    personalOrBrand: data.user.onboarding.personalOrBrand,
    background: data.user.onboarding.background,
    additionalReferencesInfo: data.user.onboarding.additionalReferencesInfo,
    phrases: data.user.onboarding.phrases,
    additionalVoiceInfo: data.user.onboarding.additionalVoiceInfo,
    additionalGoals: data.user.onboarding.additionalGoals,
    linkedInExperiences: null as any[] | null,
    fileLore: data.files.lore,
  }

  if (data.linkedinData && data.linkedinData.experiences?.length > 0) {
    promptData.linkedInExperiences = data.linkedinData.experiences?.map((exp) => ({
      company: exp.company,
      title: exp.title,
      duration: exp.duration,
      description: exp.description,
      isCurrent: exp.is_current,
    }))
  }

  const prompt = `Create lore and backstory elements for ${promptData.name}. Lore should capture interesting background details, personal beliefs, motivations, and character-defining moments that help understand who they are beyond just their professional bio.

Available information:
${promptData.personalOrBrand === "personal" ? "This is a personal brand" : "This is a company/organization brand"}

${promptData.background ? `Background: ${promptData.background}` : ""}
${promptData.additionalReferencesInfo ? `Additional context: ${promptData.additionalReferencesInfo}` : ""}
${promptData.phrases && promptData.phrases.length > 0 ? `Personal phrases/mottos: ${promptData.phrases.join(", ")}` : ""}
${promptData.additionalVoiceInfo ? `Voice/personality notes: ${promptData.additionalVoiceInfo}` : ""}
${promptData.additionalGoals ? `Additional goals: ${promptData.additionalGoals}` : ""}

${
  promptData.linkedInExperiences
    ? `Career Journey:
${promptData.linkedInExperiences
  .map(
    (exp) => `
- ${exp.isCurrent ? "Currently" : "Previously"} worked as ${exp.title} at ${exp.company} for ${exp.duration}
  ${exp.description}
`,
  )
  .join("")}`
    : ""
}

${
  promptData.fileLore && promptData.fileLore.length > 0
    ? `${promptData.name} added these files that contain personal stories and character insights:
    
${promptData.fileLore.map((file, index) => {
  return `
    File ${index + 1} Summary: ${file.summary}
    File ${index + 1} Lore Elements: ${file.lore.join(", ")}
  `
})}`
    : ""
}

Generate 5-7 lore statements that reveal their personality, values, motivations, interesting background details, or character-defining experiences. These should feel personal and help someone understand what drives them and what makes them unique.

Examples of good lore:
- "Believes that the best solutions come from understanding the human element behind every problem"
- "Started coding at age 12 when they wanted to build a game for their younger sibling"
- "Has a philosophy that 'done is better than perfect' and applies this to all their projects"

IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["lore statement 1", "lore statement 2", "lore statement 3"]`

  const response = await callLLM<string[]>(prompt, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 3000,
    zodSchema: loreResponseSchema,
  })
  if (!response || response.length === 0) {
    throw new GenerationError("[Generate Lore] Failed to generate lore")
  }
  return response
}
