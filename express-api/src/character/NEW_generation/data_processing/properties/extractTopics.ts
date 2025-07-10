import z from "zod"
import callLLM from "@squib/llm"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const fileTopicResponseSchema = z.object({
  summary: z.string(),
  topics: z.array(z.string()),
})

export default async function extractTopics(fileContent: string, userName: string) {
  const maxLength = 50000
  const truncatedContent =
    fileContent.length > maxLength ? fileContent.substring(0, maxLength) + "..." : fileContent

  const extractionPrompt = `Analyze the following document content and extract information that would be relevant for identifying topics that ${userName} discusses or is interested in.
  
  Document content:
  ${truncatedContent}
  
  Extract and return information about:
  1. Subject areas, industries, or fields mentioned
  2. Projects, initiatives, or work discussed
  3. Technologies, tools, or methodologies referenced
  4. Interests, hobbies, or passion areas
  5. Professional expertise areas
  6. Themes or recurring concepts
  
  Focus on identifying what topics this person would likely discuss based on the content. Return specific, actionable topic areas.
  
  Return 2-4 topics. If no relevant topics can be extracted, return an empty array: []
  
  Also return a summary of the file. This summary should be between 3-5 sentences and should be a summary of the contents, theme, and purpose of the file.
  
  IMPORTANT: Return ONLY a valid JSON object of the summary and strings containing the topic-relevant information. No other text or explanation. Format: { "summary" : "summary of the file" , "topics" : ["topic1", "topic2", "topic3"] }`

  const response = await callLLM<{
    summary: string
    topics: string[]
  }>(extractionPrompt, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 4000,
    systemPrompt: `Return ONLY valid JSON. No other text, formatting, or explanation. Format: { "summary" : "summary of the file" , "topics" : ["topic1", "topic2", "topic3"] }`,
    zodSchema: fileTopicResponseSchema,
  })

  if (!response) {
    console.log(`[Extract Topic Info] Failed to extract topic information from file`)
    return {
      summary: "",
      topics: [],
    }
  }

  return response
}
