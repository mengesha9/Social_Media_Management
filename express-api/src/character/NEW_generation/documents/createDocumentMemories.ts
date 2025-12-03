import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { db, memoriesTable } from "@squib/db"
import z from "zod"
import crypto from "crypto"
import { ANTHROPIC_CHAR_KEY } from "../../../index"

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
  importance: "high" | "medium" | "low"
  topics: string[]
  chunkType: "key_insight" | "context" | "detail"
  summary: string
}

const documentChunkingSchema = z.object({
  chunks: z.array(
    z.object({
      content: z.string().describe("The text content of this chunk (500-800 characters)"),
      importance: z
        .enum(["high", "medium", "low"])
        .describe("Importance level based on relevance and value"),
      topics: z.array(z.string()).describe("Topics this chunk relates to"),
      chunkType: z
        .enum(["key_insight", "context", "detail"])
        .describe("Type of information in this chunk"),
      summary: z.string().describe("Brief 1-sentence summary of this chunk's main point"),
    }),
  ),
})

/**
 * Create document memories by chunking content and storing as knowledge memories
 */
export async function createDocumentMemories(
  options: CreateDocumentMemoriesOptions,
): Promise<CreateDocumentMemoriesResult> {
  const {
    documentContent,
    documentSummary,
    documentName,
    agentId,
    characterTopics,
    maxChunks = 15,
  } = options

  try {
    logger.info(
      `[CHUNK] Creating document memories for "${documentName}" (${documentContent.length} chars, ${characterTopics.length} topics, maxChunks: ${maxChunks})`,
    )

    // Validate input parameters
    if (!documentContent || documentContent.trim().length === 0) {
      logger.error(`[CHUNK] Document content is empty for "${documentName}"`)
      return {
        success: false,
        memoriesCreated: 0,
        error: "Document content is empty",
      }
    }

    if (!agentId) {
      logger.error(`[CHUNK] Agent ID is missing for "${documentName}"`)
      return {
        success: false,
        memoriesCreated: 0,
        error: "Agent ID is required",
      }
    }

    logger.info(`[CHUNK] Starting semantic chunking for "${documentName}"`)

    // 1. Create semantic chunks using AI
    const chunks = await createSemanticChunks(
      documentContent,
      documentSummary,
      documentName,
      characterTopics,
      maxChunks,
    )

    logger.info(
      `[CHUNK] Semantic chunking completed for "${documentName}": ${chunks?.length || 0} chunks generated`,
    )

    if (!chunks || chunks.length === 0) {
      logger.error(
        `[CHUNK] No chunks generated for "${documentName}" - this should not happen with valid content`,
      )
      return {
        success: false,
        memoriesCreated: 0,
        error: "No chunks generated from document",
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
          documentName,
        })

        if (success) {
          memoriesCreated++
          logger.info(
            `[CHUNK] ✅ Created memory ${memoriesCreated}/${chunks.length}: ${chunk.summary}`,
          )
        } else {
          logger.error(`[CHUNK] ❌ Failed to create memory for chunk: ${chunk.summary}`)
        }
      } catch (error) {
        logger.error(`[CHUNK] Failed to create memory for chunk:`, error)
        // Continue with other chunks
      }
    }

    const successRate = Math.round((memoriesCreated / chunks.length) * 100)
    logger.info(
      `[CHUNK] Memory creation completed for "${documentName}": ${memoriesCreated}/${chunks.length} (${successRate}%) memories created`,
    )

    if (memoriesCreated === 0) {
      logger.error(
        `[CHUNK] CRITICAL: No memories were created for "${documentName}" despite having ${chunks.length} chunks`,
      )
    }

    return {
      success: true,
      memoriesCreated,
    }
  } catch (error) {
    logger.error("[CHUNK] Error creating document memories:", error)
    logger.error("[CHUNK] Error details:", {
      message: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
      name: error instanceof Error ? error.name : undefined,
    })
    return {
      success: false,
      memoriesCreated: 0,
      error: `Failed to create document memories: ${error instanceof Error ? error.message : "Unknown error"}`,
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
  maxChunks: number,
): Promise<DocumentChunk[]> {
  // Ensure we always try to create at least 3 chunks
  const targetChunks = Math.max(3, Math.min(maxChunks, 8))
  const topicsText =
    characterTopics.length > 0 ? characterTopics.join(", ") : "general knowledge, insights, facts"

  try {
    logger.info(
      `[CHUNK] Targeting ${targetChunks} chunks for "${documentName}" with topics: ${topicsText}`,
    )

    // Create a robust prompt that should always generate chunks
    const prompt = `Break this document into ${targetChunks} meaningful chunks for an AI agent's knowledge base.

Document: "${documentName}"
Topics: ${topicsText}

Content (first 3000 chars):
${content.substring(0, 3000)}

CREATE EXACTLY ${targetChunks} CHUNKS. Each chunk must be:
- 400-700 characters each
- Self-contained and meaningful
- Focus on key insights and facts
- Assign importance: high/medium/low
- Assign type: key_insight/context/detail
${characterTopics.length > 0 ? `- Match topics when possible: ${characterTopics.slice(0, 5).join(", ")}` : "- Extract the most important information"}

IMPORTANT: You MUST return exactly ${targetChunks} chunks. Even if the content seems limited, extract ${targetChunks} distinct pieces of information.`

    logger.info(
      `[CHUNK] Sending chunking request to LLM for "${documentName}" (content: ${content.length} chars, target: ${targetChunks} chunks)`,
    )

    const response = await callLLM<z.infer<typeof documentChunkingSchema>>(prompt, {
      apiKey: ANTHROPIC_CHAR_KEY,
      maxTokens: 2500,
      maxTimeout: 30000,
      zodSchema: documentChunkingSchema,
      provider: "anthropic",
      temperature: 0.5,
    })

    logger.info(`[CHUNK] Received LLM response for "${documentName}"`)

    if (!response || !response.chunks) {
      logger.error(
        `[CHUNK] LLM returned invalid response for "${documentName}": ${JSON.stringify(response)}`,
      )
      throw new Error("No chunks returned from LLM")
    }

    if (response.chunks.length === 0) {
      logger.error(`[CHUNK] LLM returned empty chunks array for "${documentName}"`)
      throw new Error("LLM returned empty chunks array")
    }

    if (response.chunks.length < targetChunks) {
      logger.warn(
        `[CHUNK] LLM returned fewer chunks than requested for "${documentName}": ${response.chunks.length}/${targetChunks}`,
      )
    }

    logger.info(
      `[CHUNK] ✅ Successfully generated ${response.chunks.length} semantic chunks for "${documentName}"`,
    )

    // Validate each chunk has required properties
    const validChunks = response.chunks.filter(
      (chunk) =>
        chunk.content &&
        chunk.content.length > 50 &&
        chunk.summary &&
        chunk.importance &&
        chunk.chunkType,
    )

    if (validChunks.length < response.chunks.length) {
      logger.warn(
        `[CHUNK] Filtered out ${response.chunks.length - validChunks.length} invalid chunks for "${documentName}"`,
      )
    }

    if (validChunks.length === 0) {
      throw new Error(`All generated chunks were invalid for "${documentName}"`)
    }

    return validChunks
  } catch (error) {
    logger.error(`[CHUNK] Error generating semantic chunks for "${documentName}":`, error)

    // Fallback: Create simple chunks if AI fails
    logger.info(`[CHUNK] Attempting fallback chunking for "${documentName}"`)
    try {
      return createFallbackChunks(content, documentName, characterTopics, targetChunks)
    } catch (fallbackError) {
      logger.error(`[CHUNK] Fallback chunking also failed for "${documentName}":`, fallbackError)
      throw error // Throw original error
    }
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
        `source:${options.documentName.toLowerCase().replace(/\s+/g, "_")}`,
        ...options.topics.map((topic) => `topic:${topic.toLowerCase()}`),
      ],
      createdAt: new Date(),
      feedback: null,
      executedAt: null,
    })

    logger.debug(`[CHUNK] Successfully stored memory ${memoryId}`)
    return true
  } catch (error) {
    logger.error("[CHUNK] Error storing document memory:", error)
    logger.error("[CHUNK] Database error details:", {
      message: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
      name: error instanceof Error ? error.name : undefined,
      agentId: options.agentId,
      contentLength: options.content?.length,
      documentName: options.documentName,
    })
    return false
  }
}

/**
 * Fallback chunking method if AI fails
 */
function createFallbackChunks(
  content: string,
  documentName: string,
  characterTopics: string[],
  targetChunks: number,
): DocumentChunk[] {
  logger.info(`[CHUNK] Creating ${targetChunks} fallback chunks for "${documentName}"`)

  const chunkSize = Math.ceil(content.length / targetChunks)
  const chunks: DocumentChunk[] = []

  for (let i = 0; i < targetChunks; i++) {
    const start = i * chunkSize
    const end = Math.min(start + chunkSize, content.length)
    const chunkContent = content.substring(start, end).trim()

    if (chunkContent.length > 50) {
      // Only include meaningful chunks
      chunks.push({
        content: chunkContent,
        importance: i < 2 ? "high" : i < Math.ceil(targetChunks * 0.6) ? "medium" : "low",
        topics: characterTopics.slice(0, 3), // Use first 3 topics
        chunkType:
          i === 0 ? "key_insight" : i < Math.ceil(targetChunks * 0.5) ? "context" : "detail",
        summary: `Content section ${i + 1} from ${documentName}`,
      })
    }
  }

  logger.info(`[CHUNK] Created ${chunks.length} fallback chunks for "${documentName}"`)
  return chunks
}
