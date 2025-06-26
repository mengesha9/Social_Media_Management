import z from "zod"
import callLLMWithRetry from "../../utils/callLLMWithRetry"
import CHARACTER_GEN_CONFIG from "../../character-gen-config"
import countLLMTokens from "../../utils/countLLMTokens"

const fileAdjectivesResponseSchema = z.object({
  summary: z.string(),
  adjectives: z.array(z.string()),
})

export default async function extractAdjectives(
  fileContent: string,
  userName: string
) {
  const maxLength = 50000
  const truncatedContent =
    fileContent.length > maxLength
      ? fileContent.substring(0, maxLength) + "..."
      : fileContent

  const extractionPrompt = `Analyze the following document content and extract personality adjectives, character descriptors, or communication style characteristics that describe ${userName} based on this document.
  
  Document content:
  ${truncatedContent}
  
  ONLY extract adjectives if this document contains:
  1. Personality descriptions or character assessments
  2. Communication style examples or analyses
  3. Behavioral patterns or tendencies
  4. Professional demeanor or approach descriptions
  5. Writing samples that reveal personality traits
  6. Feedback or assessments about their character
  
  If this document is about technical processes, financial data, project specifications, or other content that doesn't reveal personality, return empty adjectives array.
  
  Extract 2-5 adjectives that describe their personality, communication style, or character traits.
  
  Also return a summary of the file. This summary should be between 3-5 sentences and should focus on the personality-descriptive aspects of the file.
  
  IMPORTANT: Return ONLY a valid JSON object. If no relevant adjectives can be extracted, return empty array. Format: { "summary" : "summary of personality-descriptive content" , "adjectives" : ["adjective1", "adjective2"] }`

  const response = await callLLMWithRetry<{
    summary: string
    adjectives: string[]
  }>(extractionPrompt, {
    maxTokens: 4000,
    systemPrompt: `Return ONLY valid JSON. No other text, formatting, or explanation.`,
    zodSchema: fileAdjectivesResponseSchema,
  })
  if (CHARACTER_GEN_CONFIG.countTokens) {
    const tokenCount = await countLLMTokens(extractionPrompt)
    console.log(`[Token count] extracting adjectives from file: ${tokenCount}`)
  }

  if (!response) {
    console.log(
      `[Extract Adjectives Info] Failed to extract adjectives information from file`
    )
    return {
      summary: "",
      adjectives: [],
    }
  }

  return response
}
