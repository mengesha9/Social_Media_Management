import z from "zod"
import callLLM from "@squib/llm"
import { ANTHROPIC_CHAR_KEY, OPENAI_CHAR_KEY } from "express-api/src"
import createClient from "../../../utils/createClient"
import { documentUploadsTable, InferSelectModel } from "@squib/db"
import logger from "@squib/logger"

type GenerateDocumentSummaryResponse = {
  id: string
  documentSummary: z.infer<typeof documentSummarySchema> | null
  error: string | null
}

const documentSummarySchema = z.object({
  title: z
    .string()
    .nullable()
    .describe("The title or main heading of the document"),
  main_topics: z
    .array(z.string())
    .describe("3-5 primary topics covered in the document"),
  key_points: z
    .array(z.string())
    .describe("5-8 most important facts, insights, or takeaways"),
  document_type: z
    .enum(["report", "article", "manual", "guide", "presentation", "other"])
    .describe("The type of document"),
  summary: z
    .string()
    .describe("A concise 2-3 sentence summary of the document's main content and purpose")
})

export default async function generateDocumentSummary(
  documentRow: InferSelectModel<typeof documentUploadsTable>,
): Promise<GenerateDocumentSummaryResponse> {
  if (!documentRow) {
    return { id: "", documentSummary: null, error: `Document upload id is required.` }
  }

  if (!documentRow.isParsed || !documentRow.parsedPath) {
    return { 
      id: documentRow.id, 
      documentSummary: null, 
      error: "Document must be parsed before generating summary" 
    }
  }

  try {
    const supabase = createClient()
    
    // Get the parsed text content
    const { data: parsedTextData, error: textError } = await supabase.storage
      .from("agent-create-files")
      .download(documentRow.parsedPath)
    
    if (!parsedTextData || textError) {
      logger.error("Error downloading parsed text:", textError)
      return { id: documentRow.id, documentSummary: null, error: "Error accessing parsed text" }
    }

    const textContent = await parsedTextData.text()
    
    if (!textContent || textContent.trim().length === 0) {
      return { 
        id: documentRow.id, 
        documentSummary: null, 
        error: "No text content found in parsed document" 
      }
    }

    const prompt = `Analyze this document and provide a JSON summary.

Document Content (first 2000 chars):
${textContent.substring(0, 2000)}

Provide a JSON response with:
- title: Document title (string or null)
- main_topics: Array of 3-5 main topics (strings)
- key_points: Array of 5-8 key insights (strings)  
- document_type: "report", "article", "manual", "guide", "presentation", or "other"
- summary: Brief 2-sentence overview (string)

Example format:
{
  "title": "Document Title",
  "main_topics": ["Topic 1", "Topic 2"],
  "key_points": ["Point 1", "Point 2"],
  "document_type": "report",
  "summary": "This document covers X. It explains Y."
}`

    // Try Anthropic first for text analysis, fallback to OpenAI
    let documentSummary = null
    
    logger.info(`[GENERATE SUMMARY] Starting AI analysis for document "${documentRow.name}" (${textContent.length} chars)`)
    
    try {
      logger.info("[GENERATE SUMMARY] Attempting Anthropic API call")
      documentSummary = await callLLM<z.infer<typeof documentSummarySchema>>(prompt, {
        apiKey: ANTHROPIC_CHAR_KEY,
        maxTokens: 1000,
        zodSchema: documentSummarySchema,
        provider: "anthropic",
      })
      logger.info("[GENERATE SUMMARY] Anthropic API call successful")
    } catch (error) {
      logger.error("[GENERATE SUMMARY] Error generating document summary with Anthropic:", error)
      logger.info("[GENERATE SUMMARY] Falling back to OpenAI")
      try {
        documentSummary = await callLLM<z.infer<typeof documentSummarySchema>>(prompt, {
          apiKey: OPENAI_CHAR_KEY,
          maxTokens: 1000,
          zodSchema: documentSummarySchema,
          provider: "openai",
        })
        logger.info("[GENERATE SUMMARY] OpenAI API call successful")
      } catch (openaiError) {
        logger.error("[GENERATE SUMMARY] Error generating document summary with OpenAI:", openaiError)
        throw openaiError
      }
    }
    
    if (!documentSummary) {
      throw new Error("Failed to generate document summary - no response from LLM")
    }
    
    logger.info(`[GENERATE SUMMARY] Generated summary for "${documentRow.name}": ${JSON.stringify(documentSummary).substring(0, 200)}...`)

    return { id: documentRow.id, documentSummary: documentSummary, error: null }
  } catch (error) {
    logger.error("Error generating document summary:", error)
    return {
      id: documentRow.id,
      documentSummary: null,
      error: "Error generating document summary: " + error,
    }
  }
}