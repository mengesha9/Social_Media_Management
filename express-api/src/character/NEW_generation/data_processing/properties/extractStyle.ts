import z from "zod"
import callLLM from "@squib/llm"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const fileStyleResponseSchema = z.object({
  summary: z.string(),
  style: z.object({
    all: z.array(z.string()),
    chat: z.array(z.string()),
    post: z.array(z.string()),
  }),
})

export default async function extractStyle(fileContent: string, userName: string) {
  const maxLength = 50000
  const truncatedContent =
    fileContent.length > maxLength ? fileContent.substring(0, maxLength) + "..." : fileContent

  const extractionPrompt = `Analyze the following document content and extract style guidelines, communication patterns, or writing characteristics that ${userName} uses based on this document.
    
    Document content:
    ${truncatedContent}
    
    ONLY extract style information if this document contains:
    1. Writing samples or examples of their communication
    2. Style guides or communication guidelines they follow
    3. Brand voice documentation or personality guides
    4. Examples of their posts, messages, or written content
    5. Communication strategy or tone guidelines
    
    If this document is about technical knowledge, financial data, project plans, resumes, or other non-style content, return empty style arrays.
    
    Extract 1-3 style guidelines for each category:
    - all: General style rules that apply to all communication
    - chat: Specific guidelines for conversations and replies  
    - post: Specific guidelines for social media posts
    
    Also return a summary of the file. This summary should be between 3-5 sentences and should focus on the style-related aspects of the file.
    
    IMPORTANT: Return ONLY a valid JSON object. If no relevant style information can be extracted, return empty arrays for all categories. Format: { "summary" : "summary of style-related content" , "style" : { "all": ["style1"], "chat": ["chat1"], "post": ["post1"] } }`

  const response = await callLLM<{
    summary: string
    style: {
      all: string[]
      chat: string[]
      post: string[]
    }
  }>(extractionPrompt, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 4000,
    systemPrompt: `Return ONLY valid JSON. No other text, formatting, or explanation.`,
    zodSchema: fileStyleResponseSchema,
  })

  if (!response) {
    console.log(`[Extract Style Info] Failed to extract style information from file`)
    return {
      summary: "",
      style: {
        all: [],
        chat: [],
        post: [],
      },
    }
  }

  return response
}
