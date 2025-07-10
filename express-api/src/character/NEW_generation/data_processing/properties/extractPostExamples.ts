import z from "zod"
import callLLM from "@squib/llm"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const filePostExamplesResponseSchema = z.object({
  summary: z.string(),
  examples: z.array(z.string()),
})

export default async function extractPostExamples(fileContent: string, userName: string) {
  const maxLength = 50000
  const truncatedContent =
    fileContent.length > maxLength ? fileContent.substring(0, maxLength) + "..." : fileContent

  const extractionPrompt = `Analyze the following document content and extract examples of social media posts, writing samples, or content examples that demonstrate ${userName}'s posting style and voice.
  
  Document content:
  ${truncatedContent}
  
  ONLY extract post examples if this document contains:
  1. Actual social media posts or content examples
  2. Writing samples that demonstrate their voice
  3. Content templates or examples they use
  4. Blog posts, articles, or published content
  5. Marketing copy or messaging examples
  6. Communication samples that show their style
  
  If this document is about technical documentation, financial data, project plans, or other content that doesn't show their posting style, return empty examples array.
  
  Extract 1-3 examples that demonstrate their posting style and voice. These should be suitable as examples for content generation.
  
  Also return a summary of the file. This summary should be between 3-5 sentences and should focus on the content/posting style aspects of the file.
  
  IMPORTANT: Return ONLY a valid JSON object. If no relevant post examples can be extracted, return empty array. Format: { "summary" : "summary of content/style aspects" , "examples" : ["example 1", "example 2"] }`

  const response = await callLLM<{
    summary: string
    examples: string[]
  }>(extractionPrompt, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 4000,
    systemPrompt: `Return ONLY valid JSON. No other text, formatting, or explanation.`,
    zodSchema: filePostExamplesResponseSchema,
  })

  if (!response) {
    console.log(
      `[Extract Post Examples Info] Failed to extract post examples information from file`,
    )
    return {
      summary: "",
      examples: [],
    }
  }

  return response
}
