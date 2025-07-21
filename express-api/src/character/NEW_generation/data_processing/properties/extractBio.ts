import z from "zod"
import callLLM from "@squib/llm"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"
import logger from "@squib/logger"

const fileBioResponseSchema = z.object({
  summary: z.string(),
  bio: z.array(z.string()),
})

export default async function extractBio(fileContent: string, userName: string) {
  const maxLength = 50000
  const truncatedContent =
    fileContent.length > maxLength ? fileContent.substring(0, maxLength) + "..." : fileContent

  const extractionPrompt = `Analyze the following document content and extract biographical information, professional background, or career details about ${userName} based on this document.
  
  Document content:
  ${truncatedContent}
  
  ONLY extract biographical information if this document contains:
  1. Professional experience or career history
  2. Educational background or qualifications
  3. Achievements, awards, or recognition
  4. Company or organizational affiliations
  5. Professional roles or positions held
  6. Career milestones or significant accomplishments
  
  If this document is about technical processes, style guides, project plans, or other non-biographical content, return empty bio array.
  
  Extract 1-3 biographical statements that capture their professional background, expertise, and key achievements.
  
  Also return a summary of the file. This summary should be between 3-5 sentences and should focus on the biographical aspects of the file.
  
  IMPORTANT: Return ONLY a valid XML object. If no relevant biographical information can be extracted, return empty array.`

  const response = await callLLM<{
    summary: string
    bio: string[]
  }>(extractionPrompt, {
    maxTokens: 4000,
    zodSchema: fileBioResponseSchema,
    apiKey: ANTHROPIC_CHAR_KEY,
  })

  if (!response) {
    logger.info(`[Extract Bio Info] Failed to extract bio information from file`)
    return {
      summary: "",
      bio: [],
    }
  }

  return response
}
