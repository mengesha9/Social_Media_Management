import z from "zod"
import { MessageExample } from "../../character-file/initial/properties/generateMessageExamples"
import CHARACTER_GEN_CONFIG from "../../character-gen-config"
import callLLMWithRetry from "../../utils/callLLMWithRetry"
import countLLMTokens from "../../utils/countLLMTokens"

const fileMessageExamplesResponseSchema = z.object({
  summary: z.string(),
  examples: z.array(
    z.array(
      z.object({
        user: z.string(),
        content: z.object({
          text: z.string(),
        }),
      })
    )
  ),
})

export default async function extractMessageExamples(
  fileContent: string,
  userName: string
) {
  const maxLength = 50000
  const truncatedContent =
    fileContent.length > maxLength
      ? fileContent.substring(0, maxLength) + "..."
      : fileContent

  const extractionPrompt = `Analyze the following document content and extract conversation examples, chat logs, or message exchanges that demonstrate ${userName}'s conversational style and communication approach.
  
  Document content:
  ${truncatedContent}
  
  ONLY extract message examples if this document contains:
  1. Actual conversation logs or chat transcripts
  2. Email exchanges or communication examples
  3. Customer service interactions or support conversations
  4. Interview transcripts or Q&A sessions
  5. Meeting notes with dialogue or discussion
  6. Examples of their conversational communication style
  
  If this document is about technical documentation, financial data, project specifications, or other content that doesn't show conversational patterns, return empty examples array.
  
  Extract 1-2 conversation examples that demonstrate their communication style in conversations. Each conversation should be 2-4 exchanges.
  
  Also return a summary of the file. This summary should be between 3-5 sentences and should focus on the conversational/communication aspects of the file.
  
  IMPORTANT: Return ONLY a valid JSON object. If no relevant conversation examples can be extracted, return empty array. Format: { "summary" : "summary of conversational content" , "examples" : [[{"user": "user1", "content": {"text": "message"}}, {"user": "${userName}", "content": {"text": "response"}}]] }`

  const response = await callLLMWithRetry<{
    summary: string
    examples: MessageExample[][]
  }>(extractionPrompt, {
    maxTokens: 4000,
    systemPrompt: `Return ONLY valid JSON. No other text, formatting, or explanation.`,
    zodSchema: fileMessageExamplesResponseSchema,
  })
  if (CHARACTER_GEN_CONFIG.countTokens) {
    const tokenCount = await countLLMTokens(extractionPrompt, {
      maxTokens: 4000,
      systemPrompt: `Return ONLY valid JSON. No other text, formatting, or explanation.`,
      zodSchema: fileMessageExamplesResponseSchema,
    })
    console.log(`[Extract Message Examples Info] Token count: ${tokenCount}`)
  }

  if (!response) {
    console.log(
      `[Extract Message Examples Info] Failed to extract message examples information from file`
    )
    return {
      summary: "",
      examples: [],
    }
  }

  return response
}
