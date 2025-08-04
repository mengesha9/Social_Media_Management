import { db, eq, documentUploadsTable, InferSelectModel, agentsTable } from "@squib/db"
import logger from "@squib/logger"
import createClient from "../../../utils/createClient"

export interface ProcessDocumentMemoriesOptions {
  documentId: string
  agentId: string
  maxChunksPerDocument?: number
}

export interface ProcessDocumentMemoriesResult {
  success: boolean
  memoriesCreated: number
  documentName: string
  error?: string
}

/**
 * Process a document and generate memory chunks for RAG retrieval
 * Creates semantic chunks from document content and stores them as knowledge memories
 */
export async function processDocumentMemories(
  options: ProcessDocumentMemoriesOptions
): Promise<ProcessDocumentMemoriesResult> {
  const { documentId, agentId, maxChunksPerDocument = 15 } = options

  try {
    logger.info(`[MEMORY] Processing document memories for document ${documentId}`)

    // 1. Get document from database
    const document = await db.query.documentUploadsTable.findFirst({
      where: eq(documentUploadsTable.id, documentId),
    })

    if (!document) {
      return {
        success: false,
        memoriesCreated: 0,
        documentName: "Unknown",
        error: "Document not found"
      }
    }

    // 2. Verify document is parsed and has AI summary
    if (!document.isParsed || !document.parsedPath) {
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Document must be parsed before generating memories"
      }
    }

    if (!document.ai_summary) {
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Document must have AI summary before generating memories"
      }
    }

    // 3. Get parsed content from Supabase
    const supabase = createClient()
    const { data: parsedTextData, error: textError } = await supabase.storage
      .from("agent-create-files")
      .download(document.parsedPath)

    if (!parsedTextData || textError) {
      logger.error("Error downloading parsed text:", textError)
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Could not access parsed document content"
      }
    }

    const parsedContent = await parsedTextData.text()
    
    if (!parsedContent || parsedContent.trim().length === 0) {
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "No content found in parsed document"
      }
    }

    // 4. Get agent's character for topic matching
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
      with: { character: true }
    })

    if (!agent?.character) {
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Agent character not found"
      }
    }

    // 5. Create semantic chunks using DocumentMemoryGenerator
    const { createDocumentMemories } = await import('./createDocumentMemories')
    
    const chunkingResult = await createDocumentMemories({
      documentContent: parsedContent,
      documentSummary: document.ai_summary,
      documentName: document.name,
      agentId,
      characterTopics: agent.character.topics || [],
      maxChunks: maxChunksPerDocument
    })

    if (!chunkingResult.success) {
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: chunkingResult.error || "Failed to create document memories"
      }
    }

    logger.info(
      `[MEMORY] Document memory processing complete for "${document.name}": ` +
      `created ${chunkingResult.memoriesCreated} knowledge memories`
    )

    return {
      success: true,
      memoriesCreated: chunkingResult.memoriesCreated,
      documentName: document.name,
    }

  } catch (error) {
    logger.error("Error processing document memories:", error)
    return {
      success: false,
      memoriesCreated: 0,
      documentName: "Unknown",
      error: `Failed to process document memories: ${error instanceof Error ? error.message : "Unknown error"}`
    }
  }
}

/**
 * Process multiple documents in batch
 */
export async function processMultipleDocumentMemories(
  documentIds: string[],
  agentId: string,
  maxChunksPerDocument?: number
): Promise<ProcessDocumentMemoriesResult[]> {
  const results: ProcessDocumentMemoriesResult[] = []

  for (const documentId of documentIds) {
    try {
      const result = await processDocumentMemories({
        documentId,
        agentId,
        maxChunksPerDocument
      })
      results.push(result)
    } catch (error) {
      logger.error(`Error processing document ${documentId}:`, error)
      results.push({
        success: false,
        memoriesCreated: 0,
        documentName: "Unknown",
        error: `Failed to process document: ${error instanceof Error ? error.message : "Unknown error"}`
      })
    }
  }

  return results
}