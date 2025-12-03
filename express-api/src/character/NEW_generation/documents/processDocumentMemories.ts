import { agentsTable, db, documentUploadsTable, eq, InferSelectModel } from "@squib/db"
import logger from "@squib/logger"
import createClient from "../../../utils/createClient"

interface ProcessDocumentMemoriesOptions {
  documentId: string
  agentId: string
  maxChunksPerDocument?: number
}

interface ProcessDocumentMemoriesResult {
  success: boolean
  memoriesCreated: number
  documentName: string
  error?: string
}

/**
 * Process a document and generate memory chunks for RAG retrieval
 * Creates semantic chunks from document content and stores them as knowledge memories
 */
async function processDocumentMemories(
  options: ProcessDocumentMemoriesOptions,
): Promise<ProcessDocumentMemoriesResult> {
  const { documentId, agentId, maxChunksPerDocument = 15 } = options

  try {
    logger.info(`[MEMORY] Processing document memories for document ${documentId}`)
    logger.info(
      `[MEMORY] Input parameters: documentId=${documentId}, agentId=${agentId}, maxChunksPerDocument=${maxChunksPerDocument}`,
    )

    // 1. Get document from database
    logger.info(`[MEMORY] Step 1: Fetching document from database`)
    const document = await db.query.documentUploadsTable.findFirst({
      where: eq(documentUploadsTable.id, documentId),
    })

    logger.info(`[MEMORY] Document query result: ${document ? "found" : "not found"}`)

    if (!document) {
      return {
        success: false,
        memoriesCreated: 0,
        documentName: "Unknown",
        error: "Document not found",
      }
    }

    // 2. Verify document is parsed and has AI summary
    logger.info(
      `[MEMORY] Step 2: Checking document status - isParsed: ${document.isParsed}, parsedPath: ${!!document.parsedPath}, ai_summary: ${!!document.ai_summary}`,
    )

    if (!document.isParsed || !document.parsedPath) {
      logger.error(
        `[MEMORY] Document validation failed - isParsed: ${document.isParsed}, parsedPath: ${document.parsedPath}`,
      )
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Document must be parsed before generating memories",
      }
    }

    if (!document.ai_summary) {
      logger.error(`[MEMORY] Document validation failed - missing AI summary`)
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Document must have AI summary before generating memories",
      }
    }

    // 3. Get parsed content from Supabase
    logger.info(`[MEMORY] Step 3: Downloading parsed content from path: ${document.parsedPath}`)
    const supabase = createClient()
    const { data: parsedTextData, error: textError } = await supabase.storage
      .from("agent-create-files")
      .download(document.parsedPath)

    if (!parsedTextData || textError) {
      logger.error(`[MEMORY] Error downloading parsed text from ${document.parsedPath}:`, textError)
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Could not access parsed document content",
      }
    }

    logger.info(`[MEMORY] Step 4: Converting parsed data to text`)
    const parsedContent = await parsedTextData.text()

    logger.info(`[MEMORY] Parsed content length: ${parsedContent?.length || 0} characters`)

    if (!parsedContent || parsedContent.trim().length === 0) {
      logger.error(`[MEMORY] Parsed content is empty for document ${document.name}`)
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "No content found in parsed document",
      }
    }

    // 4. Get agent's character for topic matching
    logger.info(`[MEMORY] Step 5: Fetching agent and character data for agent ${agentId}`)
    const agent = (await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
      with: { character: true },
    })) as any

    if (!agent) {
      logger.error(`[MEMORY] Agent not found: ${agentId}`)
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Agent not found",
      }
    }

    // Use character topics if available, otherwise use empty array (generic processing)
    const characterTopics = agent.character?.topics || []
    logger.info(
      `[MEMORY] Agent found: ${agent.id}, has character: ${!!agent.character}, topics: ${characterTopics.length}`,
    )

    // 5. Create semantic chunks using DocumentMemoryGenerator
    logger.info(`[MEMORY] Step 6: Starting semantic chunking process`)
    const { createDocumentMemories } = await import("./createDocumentMemories")

    logger.info(
      `[MEMORY] Calling createDocumentMemories with content length: ${parsedContent.length}, maxChunks: ${maxChunksPerDocument}`,
    )
    const chunkingResult = await createDocumentMemories({
      documentContent: parsedContent,
      documentSummary: document.ai_summary,
      documentName: document.name,
      agentId,
      characterTopics: characterTopics,
      maxChunks: maxChunksPerDocument,
    })

    logger.info(
      `[MEMORY] Chunking result: success=${chunkingResult.success}, memoriesCreated=${chunkingResult.memoriesCreated}`,
    )

    if (!chunkingResult.success) {
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: chunkingResult.error || "Failed to create document memories",
      }
    }

    logger.info(
      `[MEMORY] Document memory processing complete for "${document.name}": ` +
        `created ${chunkingResult.memoriesCreated} knowledge memories`,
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
      error: `Failed to process document memories: ${error instanceof Error ? error.message : "Unknown error"}`,
    }
  }
}

/**
 * Process a document with pre-fetched summary for memory generation
 * This version is used within database transactions where the summary hasn't been committed yet
 */
export async function processDocumentMemoriesWithSummary(
  document: InferSelectModel<typeof documentUploadsTable> & { ai_summary: any },
  agentId: string,
  maxChunksPerDocument: number = 15,
): Promise<ProcessDocumentMemoriesResult> {
  try {
    logger.info(`[MEMORY] Processing document memories with summary for document ${document.id}`)
    logger.info(`[MEMORY] Document "${document.name}" has summary: ${!!document.ai_summary}`)

    // Verify document is parsed
    if (!document.isParsed || !document.parsedPath) {
      logger.error(
        `[MEMORY] Document validation failed - isParsed: ${document.isParsed}, parsedPath: ${document.parsedPath}`,
      )
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Document must be parsed before generating memories",
      }
    }

    if (!document.ai_summary) {
      logger.error(`[MEMORY] Document validation failed - missing AI summary`)
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Document must have AI summary before generating memories",
      }
    }

    // Get parsed content from Supabase
    logger.info(`[MEMORY] Downloading parsed content from path: ${document.parsedPath}`)
    const supabase = createClient()
    const { data: parsedTextData, error: textError } = await supabase.storage
      .from("agent-create-files")
      .download(document.parsedPath)

    if (!parsedTextData || textError) {
      logger.error(`[MEMORY] Error downloading parsed text from ${document.parsedPath}:`, textError)
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Could not access parsed document content",
      }
    }

    const parsedContent = await parsedTextData.text()

    logger.info(`[MEMORY] Parsed content length: ${parsedContent?.length || 0} characters`)

    if (!parsedContent || parsedContent.trim().length === 0) {
      logger.error(`[MEMORY] Parsed content is empty for document ${document.name}`)
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "No content found in parsed document",
      }
    }

    // Get agent's character for topic matching
    logger.info(`[MEMORY] Fetching agent and character data for agent ${agentId}`)
    const agent = (await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
      with: { character: true },
    })) as any

    if (!agent) {
      logger.error(`[MEMORY] Agent not found: ${agentId}`)
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: "Agent not found",
      }
    }

    const characterTopics = agent.character?.topics || []
    logger.info(
      `[MEMORY] Agent found: ${agent.id}, has character: ${!!agent.character}, topics: ${characterTopics.length}`,
    )

    // Create semantic chunks using DocumentMemoryGenerator
    logger.info(`[MEMORY] Starting semantic chunking process with provided summary`)
    const { createDocumentMemories } = await import("./createDocumentMemories")

    const chunkingResult = await createDocumentMemories({
      documentContent: parsedContent,
      documentSummary: document.ai_summary,
      documentName: document.name,
      agentId,
      characterTopics: characterTopics,
      maxChunks: maxChunksPerDocument,
    })

    logger.info(
      `[MEMORY] Chunking result: success=${chunkingResult.success}, memoriesCreated=${chunkingResult.memoriesCreated}`,
    )

    if (!chunkingResult.success) {
      return {
        success: false,
        memoriesCreated: 0,
        documentName: document.name,
        error: chunkingResult.error || "Failed to create document memories",
      }
    }

    logger.info(
      `[MEMORY] Document memory processing complete for "${document.name}": ` +
        `created ${chunkingResult.memoriesCreated} knowledge memories`,
    )

    return {
      success: true,
      memoriesCreated: chunkingResult.memoriesCreated,
      documentName: document.name,
    }
  } catch (error) {
    logger.error("Error processing document memories with summary:", error)
    return {
      success: false,
      memoriesCreated: 0,
      documentName: document.name || "Unknown",
      error: `Failed to process document memories: ${error instanceof Error ? error.message : "Unknown error"}`,
    }
  }
}

/**
 * Process multiple documents in batch
 */
export async function processMultipleDocumentMemories(
  documentIds: string[],
  agentId: string,
  maxChunksPerDocument?: number,
): Promise<ProcessDocumentMemoriesResult[]> {
  const results: ProcessDocumentMemoriesResult[] = []

  for (const documentId of documentIds) {
    try {
      const result = await processDocumentMemories({
        documentId,
        agentId,
        maxChunksPerDocument,
      })
      results.push(result)
    } catch (error) {
      logger.error(`Error processing document ${documentId}:`, error)
      results.push({
        success: false,
        memoriesCreated: 0,
        documentName: "Unknown",
        error: `Failed to process document: ${error instanceof Error ? error.message : "Unknown error"}`,
      })
    }
  }

  return results
}
