import z from "zod"
import callLLM from "@squib/llm"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const fileLoreResponseSchema = z.object({
  summary: z.string(),
  lore: z.array(z.string()),
})

export default async function extractLore(fileContent: string, userName: string) {
  const maxLength = 50000
  const truncatedContent =
    fileContent.length > maxLength ? fileContent.substring(0, maxLength) + "..." : fileContent

  const extractionPrompt = `Analyze the following document content and extract lore, backstory, personal beliefs, motivations, or character-defining information about ${userName} based on this document.
  
  Document content:
  ${truncatedContent}
  
  ONLY extract lore information if this document contains:
  1. Personal stories, anecdotes, or experiences
  2. Values, beliefs, or philosophical perspectives
  3. Motivations, inspirations, or driving forces
  4. Character-defining moments or experiences
  5. Personal journey or transformation stories
  6. Life lessons or insights they've gained
  7. Cultural background or personal influences
  
  If this document is about technical specifications, business metrics, project documentation, or other impersonal content, return empty lore array.
  
  Extract 1-3 lore statements that reveal their personality, values, motivations, or character-defining experiences.
  
  Also return a summary of the file. This summary should be between 3-5 sentences and should focus on the personal/lore aspects of the file.
  
  IMPORTANT: Return ONLY a valid JSON object. If no relevant lore can be extracted, return empty array. Format: { "summary" : "summary of personal/lore content" , "lore" : ["lore statement 1", "lore statement 2"] }`

  const response = await callLLM<{
    summary: string
    lore: string[]
  }>(extractionPrompt, {
    maxTokens: 4000,
    systemPrompt: `Return ONLY valid JSON. No other text, formatting, or explanation.`,
    zodSchema: fileLoreResponseSchema,
    apiKey: ANTHROPIC_CHAR_KEY,
  })

  if (!response) {
    console.log(`[Extract Lore Info] Failed to extract lore information from file`)
    return {
      summary: "",
      lore: [],
    }
  }

  return response
}
