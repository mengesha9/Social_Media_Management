import z from "zod"
import CHARACTER_GEN_CONFIG from "../../../character-gen-config"
import callLLMWithRetry from "../../../utils/callLLMWithRetry"
import { CharacterFileData, GenerationError } from "../createInitialCharacterFile"
import countLLMTokens from "../../../utils/countLLMTokens"

type LinkedInDataForBio = {
  about: string
  headline: string
  experience: {
    company: string
    title: string
    description: string
    duration: string
    isCurrent: boolean
  }[]
  education: {
    school: string
    degree: string
    field_of_study: string
    date_range: string
  }[]
}

const bioResponseSchema = z.array(z.string())

export default async function generateBio(data: CharacterFileData) {
  const promptData = {
    name: data.user.onboarding.name,
    personalOrBrand: data.user.onboarding.personalOrBrand,
    shortDescription: data.user.onboarding.shortDescription,
    background: data.user.onboarding.background,
    serviceDescription: data.user.onboarding.serviceDescription,
    location: data.user.onboarding.location,
    industry: data.user.onboarding.industry,
    linkedIn: null as LinkedInDataForBio | null,
    fileBio: data.files.bio,
  }

  if (data.linkedinData) {
    promptData.linkedIn = {
      about: data.linkedinData.about,
      headline: data.linkedinData.headline,
      experience:
        data.linkedinData.experiences?.slice(0, 3)?.map((exp) => ({
          company: exp.company,
          title: exp.title,
          description: exp.description,
          duration: exp.duration,
          isCurrent: exp.is_current,
        })) || [],
      education:
        data.linkedinData.educations?.slice(0, 2)?.map((edu) => ({
          school: edu.school,
          degree: edu.degree,
          field_of_study: edu.field_of_study,
          date_range: edu.date_range,
        })) || [],
    }
  }

  const prompt = `Create a comprehensive biography for ${promptData.name}. This biography will be used to represent their background and professional story for an AI persona.

Available information:
${promptData.personalOrBrand === "personal" ? "This is for a personal brand" : "This is for a company/organization brand"}

${promptData.shortDescription ? `What they do: ${promptData.shortDescription}` : ""}
${promptData.background ? `Background: ${promptData.background}` : ""}
${promptData.serviceDescription ? `Service/Value offered: ${promptData.serviceDescription}` : ""}
${promptData.location ? `Location: ${promptData.location}` : ""}
${promptData.industry ? `Industry: ${promptData.industry}` : ""}

${
  promptData.linkedIn
    ? `LinkedIn Profile Information:
About: ${promptData.linkedIn.about}
Current Position: ${promptData.linkedIn.headline}

Professional Experience:
${promptData.linkedIn.experience
  .map(
    (exp) => `
- ${exp.isCurrent ? "Currently" : "Previously"} ${exp.title} at ${exp.company} (${exp.duration})
  ${exp.description}
`
  )
  .join("")}

Education:
${promptData.linkedIn.education
  .map(
    (edu) => `
- ${edu.degree} in ${edu.field_of_study} from ${edu.school} (${edu.date_range})
`
  )
  .join("")}`
    : ""
}

${
  promptData.fileBio && promptData.fileBio.length > 0
    ? `${promptData.name} added these files that contain biographical information:
    
${promptData.fileBio.map((file, index) => {
  return `
    File ${index + 1} Summary: ${file.summary}
    File ${index + 1} Bio Details: ${file.bio.join(", ")}
  `
})}`
    : ""
}

Generate 3-5 concise biographical statements that capture their professional background, expertise, and key achievements. Each statement should be 1-2 sentences long and provide important context about who they are professionally.

IMPORTANT: Return ONLY a valid JSON array of strings. No other text or explanation. Format: ["bio statement 1", "bio statement 2", "bio statement 3"]`

  const response = await callLLMWithRetry<string[]>(prompt, {
    maxTokens: 3000,
    zodSchema: bioResponseSchema,
  })
  if (!response || response.length === 0) {
    throw new GenerationError("[Generate Bio] Failed to generate bio")
  }
  return response
}
