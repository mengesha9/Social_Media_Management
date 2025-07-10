import z from "zod"
import callLLM from "@squib/llm"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const fileSystemResponseSchema = z.object({
  summary: z.string(),
  characteristics: z.array(z.string()),
})

export default async function extractSystem(fileContent: string, userName: string) {
  const maxLength = 50000
  const truncatedContent =
    fileContent.length > maxLength ? fileContent.substring(0, maxLength) + "..." : fileContent

  const extractionPrompt = `Analyze the following document content and extract personality characteristics, behavioral guidelines, or communication approach information that would be relevant for creating a system prompt for ${userName}.
  
  Document content:
  ${truncatedContent}
  
  ONLY extract system prompt information if this document contains:
  1. Personality descriptions or character traits
  2. Communication philosophy or approach
  3. Values, beliefs, or guiding principles
  4. Behavioral patterns or tendencies
  5. Professional identity or personal brand information
  6. Leadership style or interpersonal approach
  
  If this document is about technical specifications, financial data, project timelines, or other non-personality content, return empty characteristics array.
  
  Extract 2-4 key characteristics that would help define how this person should behave as an AI persona.
  
  Also return a summary of the file. This summary should be between 3-5 sentences and should focus on the personality and behavioral aspects of the file.
  
  IMPORTANT: Return ONLY a valid JSON object. If no relevant characteristics can be extracted, return empty array. Format: { "summary" : "summary of personality-related content" , "characteristics" : ["characteristic 1", "characteristic 2"] }`

  const response = await callLLM<{
    summary: string
    characteristics: string[]
  }>(extractionPrompt, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 4000,
    systemPrompt: `Return ONLY valid JSON. No other text, formatting, or explanation.`,
    zodSchema: fileSystemResponseSchema,
  })

  if (!response) {
    console.log(`[Extract System Info] Failed to extract system information from file`)
    return {
      summary: "",
      characteristics: [],
    }
  }

  return response
}
