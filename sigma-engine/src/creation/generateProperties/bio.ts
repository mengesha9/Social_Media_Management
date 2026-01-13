import callLLM from "@squib/llm"
import z from "zod"
import { CharacterFileData, GenerationError } from "../client"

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
    name: data.onboarding.name,
    personalOrBrand: data.onboarding.personalOrBrand,
    shortDescription: data.onboarding.shortDescription,
    background: data.onboarding.background,
    serviceDescription: data.onboarding.serviceDescription,
    location: data.onboarding.location,
    industry: data.onboarding.industry,
    linkedIn: null as LinkedInDataForBio | null,
  }

  if (data.linkedinProfile) {
    const profile = data.linkedinProfile
    promptData.linkedIn = {
      about: profile.about,
      headline: profile.position,
      experience:
        profile.experience?.slice(0, 3)?.map((exp) => ({
          company: exp.company,
          title: exp.title,
          description: exp.description || "",
          duration: exp.duration || `${exp.start_date} - ${exp.end_date}`,
          isCurrent: exp.end_date === "Present",
        })) || [],
      education:
        profile.education?.slice(0, 2)?.map((edu) => ({
          school: edu.title,
          degree: edu.degree,
          field_of_study: edu.field,
          date_range: edu.description,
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
`,
  )
  .join("")}

Education:
${promptData.linkedIn.education
  .map(
    (edu) => `
- ${edu.degree} in ${edu.field_of_study} from ${edu.school} (${edu.date_range})
`,
  )
  .join("")}`
    : ""
}

Generate 3-5 concise biographical statements that capture their professional background, expertise, and key achievements. Each statement should be 1-2 sentences long and provide important context about who they are professionally.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  const response = await callLLM<string[]>(prompt, {
    apiKey: process.env.CEREBRAS_API_KEY!,
    provider: "cerebras",
    maxTokens: 3000,
    zodSchema: bioResponseSchema,
  })

  if (!response || response.length === 0) {
    throw new GenerationError("bio")
  }

  return response
}
