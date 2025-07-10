import z from "zod"
import callLLM from "@squib/llm"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const fileKnowledgeResponseSchema = z.object({
  summary: z.string(),
  knowledge: z.array(z.string()),
})

export default async function extractKnowledge(fileContent: string, userName: string) {
  const maxLength = 50000
  const truncatedContent =
    fileContent.length > maxLength ? fileContent.substring(0, maxLength) + "..." : fileContent

  const extractionPrompt = `Analyze the following document content and extract knowledge areas, expertise, skills, or specialized information that ${userName} would possess based on this document.
  
  Document content:
  ${truncatedContent}
  
  ONLY extract knowledge if this document contains information about:
  1. Technical skills, tools, or technologies
  2. Professional expertise or domain knowledge
  3. Industry-specific knowledge or experience
  4. Educational background or certifications
  5. Specialized methodologies or frameworks
  6. Research areas or subject matter expertise
  
  If this document is about personal stories, writing style guides, social media strategy, marketing copy, or other non-knowledge content, return an empty knowledge array.
  
  Extract 2-4 specific knowledge areas. Each should be concrete and actionable for content generation.
  
  Also return a summary of the file. This summary should be between 3-5 sentences and should focus on the knowledge-related aspects of the file.
  
  IMPORTANT: Return ONLY a valid JSON object. If no relevant knowledge can be extracted, return empty arrays. Format: { "summary" : "summary of the file" , "knowledge" : ["knowledge1", "knowledge2"] }`

  const response = await callLLM<{
    summary: string
    knowledge: string[]
  }>(extractionPrompt, {
    maxTokens: 4000,
    systemPrompt: `Return ONLY valid JSON. No other text, formatting, or explanation. Format: { "summary" : "summary of the file" , "knowledge" : ["knowledge1", "knowledge2"] }`,
    zodSchema: fileKnowledgeResponseSchema,
    apiKey: ANTHROPIC_CHAR_KEY,
  })

  if (!response) {
    console.log(`[Extract Knowledge Info] Failed to extract knowledge information from file`)
    return {
      summary: "",
      knowledge: [],
    }
  }

  return response
}
