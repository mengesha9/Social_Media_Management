import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"
import { db, memoriesTable } from "@squib/db"
import z from "zod"

export interface CreateDocumentMemoriesOptions {
  documentContent: string
  documentSummary: any
  documentName: string
  agentId: string
  characterTopics: string[]
  maxChunks?: number
}

export interface CreateDocumentMemoriesResult {
  success: boolean
  memoriesCreated: number
  error?: string
}

interface DocumentChunk {
  content: string
  importance: 'high' | 'medium' | 'low'
  topics: string[]
  chunkType: 'key_insight' | 'context' | 'detail'
  summary: string
}

const documentChunkingSchema = z.object({
  chunks: z.array(z.object({
    content: z.string().describe("The text content of this chunk (500-800 characters)"),
    importance: z.enum(['high', 'medium', 'low']).describe("Importance level based on relevance and value"),
    topics: z.array(z.string()).describe("Topics this chunk relates to"),
    chunkType: z.enum(['key_insight', 'context', 'detail']).describe("Type of information in this chunk"),
    summary: z.string().describe("Brief 1-sentence summary of this chunk's main point")
  }))
})

/**
 * Create document memories by chunking content and storing as knowledge memories
 */
export async function createDocumentMemories(
  options: CreateDocumentMemoriesOptions
): Promise<CreateDocumentMemoriesResult> {
  const { documentContent, documentSummary, documentName, agentId, characterTopics, maxChunks = 15 } = options

  try {
    logger.info(`[CHUNK] Creating document memories for "${documentName}" (${documentContent.length} chars)`)

    // 1. Create semantic chunks using AI
    const chunks = await createSemanticChunks(
      documentContent, 
      documentSummary, 
      documentName, 
      characterTopics, 
      maxChunks
    )

    if (!chunks || chunks.length === 0) {
      return {
        success: false,
        memoriesCreated: 0,
        error: "No chunks generated from document"
      }
    }

    // 2. Store each chunk as a knowledge memory via sigma-engine
    let memoriesCreated = 0

    for (const chunk of chunks) {
      try {
        const success = await storeDocumentMemory({
          agentId,
          content: chunk.content,
          summary: chunk.summary,
          topics: chunk.topics,
          importance: chunk.importance,
          chunkType: chunk.chunkType,
          documentName
        })

        if (success) {
          memoriesCreated++
          logger.debug(`[CHUNK] Created knowledge memory for chunk: ${chunk.summary}`)
        }
      } catch (error) {
        logger.error(`[CHUNK] Failed to create memory for chunk:`, error)
        // Continue with other chunks
      }
    }

    logger.info(`[CHUNK] Successfully created ${memoriesCreated}/${chunks.length} document memories`)

    return {
      success: true,
      memoriesCreated
    }

  } catch (error) {
    logger.error("[CHUNK] Error creating document memories:", error)
    logger.error("[CHUNK] Error details:", {
      message: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
      name: error instanceof Error ? error.name : undefined
    })
    return {
      success: false,
      memoriesCreated: 0,
      error: `Failed to create document memories: ${error instanceof Error ? error.message : "Unknown error"}`
    }
  }
}

/**
 * Create semantic chunks from document content using AI
 */
async function createSemanticChunks(
  content: string,
  summary: any,
  documentName: string,
  characterTopics: string[],
  maxChunks: number
): Promise<DocumentChunk[]> {
  try {
    // Create a simpler prompt for semantic chunking
    const prompt = `Break this document into ${Math.min(maxChunks, 8)} meaningful chunks for an AI agent's knowledge base.

Document: "${documentName}"
Topics: ${characterTopics.join(", ")}

Content (first 3000 chars):
${content.substring(0, 3000)}

Create chunks that are:
- 400-700 characters each
- Self-contained and meaningful
- Focus on key insights and facts
- Assign importance: high/medium/low
- Assign type: key_insight/context/detail
- Match topics when possible: ${characterTopics.slice(0, 5).join(", ")}

Make each chunk useful for informing responses about these topics.`

    logger.info(`[CHUNK] Sending chunking request to LLM for "${documentName}"`)
    
    const response = await callLLM<z.infer<typeof documentChunkingSchema>>(prompt, {
      apiKey: ANTHROPIC_CHAR_KEY,
      maxTokens: 2500,
      maxTimeout: 30000,
      zodSchema: documentChunkingSchema,
      provider: "anthropic",
      temperature: 0.5
    })
    
    logger.info(`[CHUNK] Received LLM response for "${documentName}"`)
    

    if (!response || !response.chunks) {
      throw new Error("No chunks returned from LLM")
    }

    logger.info(`[CHUNK] Generated ${response.chunks.length} semantic chunks for "${documentName}"`)
    return response.chunks

  } catch (error) {
    logger.error("[CHUNK] Error generating semantic chunks:", error)
    throw error
  }
}

/**
 * Store a document memory chunk directly in the database
 */
async function storeDocumentMemory(options: {
  agentId: string
  content: string
  summary: string
  topics: string[]
  importance: string
  chunkType: string
  documentName: string
}): Promise<boolean> {
  try {
    const memoryId = crypto.randomUUID()
    
    logger.debug(`[CHUNK] Storing memory chunk: ${options.content.substring(0, 100)}...`)
    
    // For now, store without embeddings (can be generated later by sigma-engine)
    await db.insert(memoriesTable).values({
      id: memoryId,
      agentId: options.agentId,
      action: "knowledge",
      content: options.content,
      platform: "document",
      embedding: null, // Will be generated by sigma-engine memory system
      status: "approved", // Document knowledge is pre-approved
      platformId: null,
      targetUserId: null,
      tags: [
        "document",
        "knowledge", 
        `importance:${options.importance}`,
        `chunk_type:${options.chunkType}`,
        `source:${options.documentName.toLowerCase().replace(/\s+/g, '_')}`,
        ...options.topics.map(topic => `topic:${topic.toLowerCase()}`)
      ],
      createdAt: new Date(),
      feedback: null,
      executedAt: null
    })

    logger.debug(`[CHUNK] Successfully stored memory ${memoryId}`)
    return true
  } catch (error) {
    logger.error("[CHUNK] Error storing document memory:", error)
    logger.error("[CHUNK] Database error details:", {
      message: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined
    })
    return false
  }
}